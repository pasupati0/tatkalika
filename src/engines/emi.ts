export type PrepaymentStrategy = 'tenure_reduction' | 'emi_reduction';

export interface EmiInput {
  principal: number;
  annualRate: number; // % p.a.
  tenureMonths: number;
  processingFeeType: 'percent' | 'flat';
  processingFeeValue: number; // % of principal or flat INR
  // Prepayment & Rate Reset
  lumpSumPrepayment?: number;
  lumpSumMonth?: number; // 1-indexed
  recurringPrepayment?: number;
  recurringFrequency?: 'monthly' | 'yearly';
  prepaymentStrategy?: PrepaymentStrategy;
  rateResetMonth?: number; // 1-indexed, 0 or undefined = disabled
  newAnnualRate?: number;
}

export interface AmortizationMonth {
  month: number;
  year: number;
  openingBalance: number;
  emiPaid: number;
  interestPaid: number;
  principalPaid: number;
  prepaymentPaid: number;
  closingBalance: number;
  appliedRate: number;
}

export interface AmortizationYear {
  year: number;
  openingBalance: number;
  totalEmi: number;
  totalInterest: number;
  totalPrincipal: number;
  totalPrepayment: number;
  closingBalance: number;
}

export interface EmiResult {
  monthlyEmi: number;
  baselineTotalInterest: number;
  baselineTotalPayment: number;
  actualTotalInterest: number;
  actualTotalPayment: number;
  totalPrepayments: number;
  processingFeeAmount: number;
  processingFeeGst: number;
  totalUpfrontCharges: number;
  netDisbursedAmount: number;
  kfsNominalApr: number; // RBI KFS Annualized IRR (nominal p.a.)
  kfsEffectiveApr: number; // Effective annual IRR
  interestSaved: number;
  monthsSaved: number;
  actualTenureMonths: number;
  monthlySchedule: AmortizationMonth[];
  yearlySchedule: AmortizationYear[];
}

export function computeStandardEmi(principal: number, annualRate: number, tenureMonths: number): number {
  if (principal <= 0 || tenureMonths <= 0) return 0;
  const r = annualRate / 12 / 100;
  if (r === 0) return principal / tenureMonths;
  const factor = Math.pow(1 + r, tenureMonths);
  return (principal * r * factor) / (factor - 1);
}

/**
 * Solves for monthly IRR using bisection so that:
 * netDisbursed = sum(cashflows[i] / (1 + irr)^(i+1))
 */
function solveMonthlyIrr(netDisbursed: number, cashflows: number[]): number {
  if (netDisbursed <= 0 || cashflows.length === 0) return 0;
  const totalOutflow = cashflows.reduce((a, b) => a + b, 0);
  if (totalOutflow <= netDisbursed) return 0;

  let low = 0;
  let high = 1.0; // 100% per month upper bound
  for (let iter = 0; iter < 80; iter++) {
    const mid = (low + high) / 2;
    let npv = -netDisbursed;
    let discount = 1;
    for (let i = 0; i < cashflows.length; i++) {
      discount *= 1 + mid;
      npv += cashflows[i] / discount;
    }
    if (npv > 0) {
      low = mid;
    } else {
      high = mid;
    }
  }
  return (low + high) / 2;
}

export function calculateEmi(input: EmiInput): EmiResult {
  const principal = Math.max(0, input.principal);
  const annualRate = Math.max(0, input.annualRate);
  const tenureMonths = Math.max(1, Math.round(input.tenureMonths));

  const baseEmi = computeStandardEmi(principal, annualRate, tenureMonths);
  const baselineTotalPayment = baseEmi * tenureMonths;
  const baselineTotalInterest = Math.max(0, baselineTotalPayment - principal);

  const processingFeeAmount =
    input.processingFeeType === 'percent'
      ? (principal * Math.max(0, input.processingFeeValue)) / 100
      : Math.max(0, input.processingFeeValue);
  const processingFeeGst = processingFeeAmount * 0.18; // 18% GST on loan processing fee
  const totalUpfrontCharges = processingFeeAmount + processingFeeGst;
  const netDisbursedAmount = Math.max(1, principal - totalUpfrontCharges);

  const lumpSumPrepayment = Math.max(0, input.lumpSumPrepayment ?? 0);
  const lumpSumMonth = Math.max(0, Math.round(input.lumpSumMonth ?? 0));
  const recurringPrepayment = Math.max(0, input.recurringPrepayment ?? 0);
  const recurringFrequency = input.recurringFrequency ?? 'yearly';
  const strategy: PrepaymentStrategy = input.prepaymentStrategy ?? 'tenure_reduction';
  const rateResetMonth = Math.max(0, Math.round(input.rateResetMonth ?? 0));
  const newAnnualRate = input.newAnnualRate !== undefined ? Math.max(0, input.newAnnualRate) : annualRate;

  let balance = principal;
  let currentRate = annualRate;
  let currentEmi = baseEmi;

  const monthlySchedule: AmortizationMonth[] = [];
  const cashflows: number[] = [];

  let actualTotalInterest = 0;
  let actualTotalPayment = 0;
  let totalPrepayments = 0;

  // Cap iterations at 600 months (50 years) to prevent infinite loop on extreme rate hikes
  const maxMonths = Math.max(tenureMonths + 120, 600);

  for (let month = 1; month <= maxMonths && balance > 0.01; month++) {
    // Handle floating rate reset
    if (rateResetMonth > 0 && month === rateResetMonth) {
      currentRate = newAnnualRate;
      const remainingMonths = Math.max(1, tenureMonths - month + 1);
      currentEmi = computeStandardEmi(balance, currentRate, remainingMonths);
    }

    const monthlyRate = currentRate / 12 / 100;
    const openingBalance = balance;
    const interestPaid = openingBalance * monthlyRate;

    let emiPaid = currentEmi;
    let principalPaid = emiPaid - interestPaid;

    // Guard against negative amortization if rate hike is extreme
    if (principalPaid < 0) {
      principalPaid = 0;
      emiPaid = interestPaid;
    }

    if (principalPaid >= openingBalance) {
      principalPaid = openingBalance;
      emiPaid = principalPaid + interestPaid;
    }

    balance = Math.max(0, openingBalance - principalPaid);

    // Compute prepayment for this month
    let prepaymentPaid = 0;
    if (balance > 0.01) {
      if (lumpSumPrepayment > 0 && month === lumpSumMonth) {
        prepaymentPaid += lumpSumPrepayment;
      }
      if (recurringPrepayment > 0) {
        if (recurringFrequency === 'monthly') {
          prepaymentPaid += recurringPrepayment;
        } else if (recurringFrequency === 'yearly' && month % 12 === 0) {
          prepaymentPaid += recurringPrepayment;
        }
      }
      if (prepaymentPaid > balance) {
        prepaymentPaid = balance;
      }
      balance = Math.max(0, balance - prepaymentPaid);
    }

    // If EMI Reduction strategy is active and prepayment occurred, recalculate EMI for remaining original tenure
    if (prepaymentPaid > 0 && strategy === 'emi_reduction' && balance > 0.01) {
      const remainingMonths = Math.max(1, tenureMonths - month);
      currentEmi = computeStandardEmi(balance, currentRate, remainingMonths);
    }

    actualTotalInterest += interestPaid;
    actualTotalPayment += emiPaid + prepaymentPaid;
    totalPrepayments += prepaymentPaid;
    cashflows.push(emiPaid + prepaymentPaid);

    monthlySchedule.push({
      month,
      year: Math.ceil(month / 12),
      openingBalance,
      emiPaid,
      interestPaid,
      principalPaid,
      prepaymentPaid,
      closingBalance: balance,
      appliedRate: currentRate,
    });
  }

  // Group into yearly schedule
  const yearlyMap = new Map<number, AmortizationYear>();
  for (const row of monthlySchedule) {
    const existing = yearlyMap.get(row.year);
    if (!existing) {
      yearlyMap.set(row.year, {
        year: row.year,
        openingBalance: row.openingBalance,
        totalEmi: row.emiPaid,
        totalInterest: row.interestPaid,
        totalPrincipal: row.principalPaid,
        totalPrepayment: row.prepaymentPaid,
        closingBalance: row.closingBalance,
      });
    } else {
      existing.totalEmi += row.emiPaid;
      existing.totalInterest += row.interestPaid;
      existing.totalPrincipal += row.principalPaid;
      existing.totalPrepayment += row.prepaymentPaid;
      existing.closingBalance = row.closingBalance;
    }
  }

  const monthlyIrr = solveMonthlyIrr(netDisbursedAmount, cashflows);
  const kfsNominalApr = monthlyIrr * 12 * 100;
  const kfsEffectiveApr = (Math.pow(1 + monthlyIrr, 12) - 1) * 100;

  const actualTenureMonths = monthlySchedule.length;
  const interestSaved = Math.max(0, baselineTotalInterest - actualTotalInterest);
  const monthsSaved = Math.max(0, tenureMonths - actualTenureMonths);

  return {
    monthlyEmi: baseEmi,
    baselineTotalInterest,
    baselineTotalPayment,
    actualTotalInterest,
    actualTotalPayment,
    totalPrepayments,
    processingFeeAmount,
    processingFeeGst,
    totalUpfrontCharges,
    netDisbursedAmount,
    kfsNominalApr,
    kfsEffectiveApr,
    interestSaved,
    monthsSaved,
    actualTenureMonths,
    monthlySchedule,
    yearlySchedule: Array.from(yearlyMap.values()),
  };
}


// --- INDIAN BANK NO-COST EMI ENGINE ---
// Per RBI guidelines, Indian banks cannot charge 0% interest on credit card EMIs.
// Merchants offer an upfront instant discount equal to the total bank interest,
// so the customer pays the original product price via EMI, PLUS 18% GST on the
// monthly interest component and any bank processing fee + 18% GST.

export interface NoCostEmiInput {
  productPrice: number; // Original MRP / Cash Price (INR)
  bankAnnualRate: number; // Credit Card EMI rate charged by Indian bank (typically 15%–16% p.a.)
  tenureMonths: number; // Typically 3, 6, 9, 12, 18, 24 months
  processingFeeType: 'flat' | 'percent';
  processingFeeValue: number; // e.g., ₹199 flat or % of discounted principal
}

export interface NoCostEmiMonth {
  month: number;
  openingBalance: number;
  principalComponent: number;
  interestComponent: number;
  gstOnInterest: number; // 18% GST on monthly interest
  baseEmi: number; // Principal + Interest (= Product Price / n)
  totalMonthlyOutflow: number; // Base EMI + 18% GST on interest
  closingBalance: number;
}

export interface NoCostEmiResult {
  productPrice: number;
  upfrontDiscount: number; // Instant merchant discount (= total bank interest)
  discountedPrincipal: number; // Actual loan amount booked on credit card
  baseMonthlyEmi: number; // Product Price / tenureMonths
  averageMonthlyOutflow: number; // Including 18% GST on interest
  firstMonthOutflow: number;
  lastMonthOutflow: number;
  totalInterestChargedByBank: number;
  totalGstOnInterest: number; // 18% of total interest
  processingFeeAmount: number;
  processingFeeGst: number; // 18% of processing fee
  totalProcessingCharges: number;
  totalActualAmountPaid: number; // Product Price + GST on Interest + Processing Fee + GST
  extraCostOverCashPrice: number; // Hidden cost paid by buyer
  effectiveAnnualCostApr: number; // True annualized IRR (%) over cash price
  monthlySchedule: NoCostEmiMonth[];
}

export function calculateNoCostEmi(input: NoCostEmiInput): NoCostEmiResult {
  const productPrice = Math.max(0, input.productPrice);
  const bankAnnualRate = Math.max(0, input.bankAnnualRate);
  const tenureMonths = Math.max(1, Math.round(input.tenureMonths));

  const baseMonthlyEmi = productPrice / tenureMonths;
  const r = bankAnnualRate / 12 / 100;

  let discountedPrincipal = productPrice;
  if (r > 0 && productPrice > 0) {
    const factor = Math.pow(1 + r, tenureMonths);
    discountedPrincipal = baseMonthlyEmi * ((factor - 1) / (r * factor));
  }

  const upfrontDiscount = Math.max(0, productPrice - discountedPrincipal);

  const processingFeeAmount =
    input.processingFeeType === 'percent'
      ? (discountedPrincipal * Math.max(0, input.processingFeeValue)) / 100
      : Math.max(0, input.processingFeeValue);
  const processingFeeGst = processingFeeAmount * 0.18;
  const totalProcessingCharges = processingFeeAmount + processingFeeGst;

  let balance = discountedPrincipal;
  let totalInterestChargedByBank = 0;
  let totalGstOnInterest = 0;
  const monthlySchedule: NoCostEmiMonth[] = [];
  const cashflows: number[] = [];

  for (let month = 1; month <= tenureMonths; month++) {
    const openingBalance = balance;
    const interestComponent = openingBalance * r;
    let principalComponent = baseMonthlyEmi - interestComponent;

    if (month === tenureMonths || principalComponent > openingBalance) {
      principalComponent = openingBalance;
    }

    const baseEmi = principalComponent + interestComponent;
    const gstOnInterest = interestComponent * 0.18;
    const totalMonthlyOutflow = baseEmi + gstOnInterest;
    balance = Math.max(0, openingBalance - principalComponent);

    totalInterestChargedByBank += interestComponent;
    totalGstOnInterest += gstOnInterest;

    // Processing fee + GST is billed in the first credit card statement
    cashflows.push(totalMonthlyOutflow + (month === 1 ? totalProcessingCharges : 0));

    monthlySchedule.push({
      month,
      openingBalance,
      principalComponent,
      interestComponent,
      gstOnInterest,
      baseEmi,
      totalMonthlyOutflow,
      closingBalance: balance,
    });
  }

  const totalActualAmountPaid =
    discountedPrincipal +
    totalInterestChargedByBank +
    totalGstOnInterest +
    totalProcessingCharges;
  const extraCostOverCashPrice = Math.max(0, totalActualAmountPaid - productPrice);

  const monthlyIrr = solveMonthlyIrr(productPrice, cashflows);
  const effectiveAnnualCostApr = monthlyIrr * 12 * 100;

  return {
    productPrice,
    upfrontDiscount,
    discountedPrincipal,
    baseMonthlyEmi,
    averageMonthlyOutflow:
      tenureMonths > 0 ? (productPrice + totalGstOnInterest) / tenureMonths : 0,
    firstMonthOutflow: monthlySchedule[0]?.totalMonthlyOutflow ?? 0,
    lastMonthOutflow: monthlySchedule[monthlySchedule.length - 1]?.totalMonthlyOutflow ?? 0,
    totalInterestChargedByBank,
    totalGstOnInterest,
    processingFeeAmount,
    processingFeeGst,
    totalProcessingCharges,
    totalActualAmountPaid,
    extraCostOverCashPrice,
    effectiveAnnualCostApr,
    monthlySchedule,
  };
}
