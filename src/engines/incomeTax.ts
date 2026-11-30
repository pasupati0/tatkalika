export type AgeGroup = 'below_60' | 'senior_60_80' | 'super_senior_80_plus';
export type ResidentialTaxStatus = 'resident' | 'nri';

export interface HraInput {
  basicPlusDa: number;
  hraReceived: number;
  annualRentPaid: number;
  isMetroCity: boolean;
}

export interface IncomeTaxInput {
  grossSalary: number;
  otherIncome: number; // Interest, rental, freelance, etc.
  nroInterestIncome: number; // Relevant when NRI
  nreInterestIncome: number; // Exempt when NRI
  isSalaried: boolean;
  ageGroup: AgeGroup;
  residentialStatus: ResidentialTaxStatus;
  // Old Regime Deductions
  deduction80C: number; // Cap ₹1,50,000
  deduction80D: number; // Health insurance
  deduction80CCD1B: number; // NPS extra cap ₹50,000
  homeLoanInterest24b: number; // Self-occupied cap ₹2,00,000
  otherOldDeductions: number;
  hra: HraInput;
}

export interface SlabBreakdownItem {
  slabLabel: string;
  rate: number;
  taxableInSlab: number;
  taxAmount: number;
}

export interface RegimeTaxResult {
  regime: 'new' | 'old';
  grossTotalIncome: number;
  standardDeduction: number;
  hraExemption: number;
  chapterViADeductions: number;
  totalDeductions: number;
  taxableIncome: number;
  slabTax: number;
  rebateAmount: number;
  rebateMarginalRelief: number;
  taxAfterRebate: number;
  surchargeRate: number;
  surchargeBeforeRelief: number;
  surchargeMarginalRelief: number;
  surchargeFinal: number;
  healthAndEducationCess: number;
  totalTaxPayable: number;
  effectiveTaxRate: number;
  slabBreakdown: SlabBreakdownItem[];
}

export interface NriSpecificSummary {
  isNri: boolean;
  section157RebateAllowed: boolean;
  nroInterestTaxable: number;
  nroTdsBase30Percent: number;
  nroTdsWithSurchargeAndCess: number;
  nreInterestExempt: number;
  dtaaReliefEligible: boolean;
  dtaaNote: string;
}

export interface IncomeTaxComparisonResult {
  newRegime: RegimeTaxResult;
  oldRegime: RegimeTaxResult;
  recommendedRegime: 'new' | 'old' | 'equal';
  taxSavings: number;
  hraExemptionComputed: number;
  nriSummary: NriSpecificSummary;
}

export function calculateHraExemption(hra: HraInput): number {
  const basic = Math.max(0, hra.basicPlusDa);
  const received = Math.max(0, hra.hraReceived);
  const rent = Math.max(0, hra.annualRentPaid);
  if (received === 0 || rent === 0 || basic === 0) return 0;

  const cond1 = received;
  const cond2 = Math.max(0, rent - 0.1 * basic);
  const cond3 = (hra.isMetroCity ? 0.5 : 0.4) * basic;
  return Math.max(0, Math.min(cond1, cond2, cond3));
}

function computeSlabTaxNewRegimeFY2627(taxableIncome: number): {
  tax: number;
  breakdown: SlabBreakdownItem[];
} {
  const slabs: { label: string; min: number; max: number; rate: number }[] = [
    { label: '₹0 – ₹4,00,000', min: 0, max: 400_000, rate: 0 },
    { label: '₹4,00,001 – ₹8,00,000', min: 400_000, max: 800_000, rate: 5 },
    { label: '₹8,00,001 – ₹12,00,000', min: 800_000, max: 1_200_000, rate: 10 },
    { label: '₹12,00,001 – ₹16,00,000', min: 1_200_000, max: 1_600_000, rate: 15 },
    { label: '₹16,00,001 – ₹20,00,000', min: 1_600_000, max: 2_000_000, rate: 20 },
    { label: '₹20,00,001 – ₹24,00,000', min: 2_000_000, max: 2_400_000, rate: 25 },
    { label: 'Above ₹24,00,000', min: 2_400_000, max: Infinity, rate: 30 },
  ];

  let tax = 0;
  const breakdown: SlabBreakdownItem[] = [];
  for (const s of slabs) {
    const taxableInSlab = Math.max(0, Math.min(taxableIncome, s.max) - s.min);
    const taxAmount = (taxableInSlab * s.rate) / 100;
    tax += taxAmount;
    breakdown.push({
      slabLabel: s.label,
      rate: s.rate,
      taxableInSlab,
      taxAmount,
    });
  }
  return { tax, breakdown };
}

function computeSlabTaxOldRegime(
  taxableIncome: number,
  ageGroup: AgeGroup,
  residentialStatus: ResidentialTaxStatus
): { tax: number; breakdown: SlabBreakdownItem[] } {
  // NRIs get standard ₹2.5L basic exemption regardless of age
  const effectiveAge: AgeGroup = residentialStatus === 'nri' ? 'below_60' : ageGroup;
  const basicExemption =
    effectiveAge === 'super_senior_80_plus'
      ? 500_000
      : effectiveAge === 'senior_60_80'
        ? 300_000
        : 250_000;

  const slabs: { label: string; min: number; max: number; rate: number }[] =
    basicExemption === 500_000
      ? [
          { label: '₹0 – ₹5,00,000', min: 0, max: 500_000, rate: 0 },
          { label: '₹5,00,001 – ₹10,00,000', min: 500_000, max: 1_000_000, rate: 20 },
          { label: 'Above ₹10,00,000', min: 1_000_000, max: Infinity, rate: 30 },
        ]
      : [
          {
            label: basicExemption === 300_000 ? '₹0 – ₹3,00,000' : '₹0 – ₹2,50,000',
            min: 0,
            max: basicExemption,
            rate: 0,
          },
          {
            label: basicExemption === 300_000 ? '₹3,00,001 – ₹5,00,000' : '₹2,50,001 – ₹5,00,000',
            min: basicExemption,
            max: 500_000,
            rate: 5,
          },
          { label: '₹5,00,001 – ₹10,00,000', min: 500_000, max: 1_000_000, rate: 20 },
          { label: 'Above ₹10,00,000', min: 1_000_000, max: Infinity, rate: 30 },
        ];

  let tax = 0;
  const breakdown: SlabBreakdownItem[] = [];
  for (const s of slabs) {
    const taxableInSlab = Math.max(0, Math.min(taxableIncome, s.max) - s.min);
    const taxAmount = (taxableInSlab * s.rate) / 100;
    tax += taxAmount;
    breakdown.push({
      slabLabel: s.label,
      rate: s.rate,
      taxableInSlab,
      taxAmount,
    });
  }
  return { tax, breakdown };
}

function getSurchargeRate(taxableIncome: number, regime: 'new' | 'old'): number {
  if (taxableIncome > 50_000_000) return regime === 'new' ? 25 : 37;
  if (taxableIncome > 20_000_000) return 25;
  if (taxableIncome > 10_000_000) return 15;
  if (taxableIncome > 5_000_000) return 10;
  return 0;
}

function computeSurchargeWithMarginalRelief(
  taxableIncome: number,
  taxAfterRebate: number,
  regime: 'new' | 'old',
  baseTaxAtThresholdFn: (inc: number) => number
): { rate: number; beforeRelief: number; marginalRelief: number; finalSurcharge: number } {
  const rate = getSurchargeRate(taxableIncome, regime);
  if (rate === 0 || taxAfterRebate <= 0) {
    return { rate: 0, beforeRelief: 0, marginalRelief: 0, finalSurcharge: 0 };
  }

  const beforeRelief = (taxAfterRebate * rate) / 100;

  let threshold = 0;
  let prevRate = 0;
  if (taxableIncome > 50_000_000 && regime === 'old') {
    threshold = 50_000_000;
    prevRate = 25;
  } else if (taxableIncome > 20_000_000) {
    threshold = 20_000_000;
    prevRate = 15;
  } else if (taxableIncome > 10_000_000) {
    threshold = 10_000_000;
    prevRate = 10;
  } else if (taxableIncome > 5_000_000) {
    threshold = 5_000_000;
    prevRate = 0;
  }

  const taxAtThreshold = baseTaxAtThresholdFn(threshold) * (1 + prevRate / 100);
  const totalWithSurcharge = taxAfterRebate + beforeRelief;
  const excessIncome = taxableIncome - threshold;
  const maxAllowedTax = taxAtThreshold + excessIncome;

  let marginalRelief = 0;
  if (totalWithSurcharge > maxAllowedTax) {
    marginalRelief = totalWithSurcharge - maxAllowedTax;
  }

  const finalSurcharge = Math.max(0, beforeRelief - marginalRelief);
  return { rate, beforeRelief, marginalRelief, finalSurcharge };
}

export function calculateIncomeTaxFY2627(input: IncomeTaxInput): IncomeTaxComparisonResult {
  const grossSalary = Math.max(0, input.grossSalary);
  const otherIncome = Math.max(0, input.otherIncome);
  const nroInterest = Math.max(0, input.nroInterestIncome);
  const nreInterest = Math.max(0, input.nreInterestIncome);
  const isNri = input.residentialStatus === 'nri';

  // For NRIs, NRE/FCNR interest is tax-exempt; NRO interest is taxable in India.
  // For Residents, both NRO & NRE accounts wouldn't typically apply, so include NRO if entered.
  const grossTotalIncome = grossSalary + otherIncome + nroInterest;

  // --- NEW TAX REGIME (FY 2026-27 / Income-tax Act, 2025) ---
  const newStdDed = input.isSalaried ? Math.min(grossSalary, 75_000) : 0;
  const newTaxableIncome = Math.max(0, grossTotalIncome - newStdDed);
  const newSlab = computeSlabTaxNewRegimeFY2627(newTaxableIncome);

  let newRebate = 0;
  let newRebateMarginalRelief = 0;
  if (!isNri) {
    if (newTaxableIncome <= 1_200_000) {
      newRebate = Math.min(newSlab.tax, 60_000);
    } else {
      // Marginal relief for residents just above ₹12,00,000
      const excessOver12L = newTaxableIncome - 1_200_000;
      if (newSlab.tax > excessOver12L) {
        newRebateMarginalRelief = newSlab.tax - excessOver12L;
      }
    }
  }

  const newTaxAfterRebate = Math.max(0, newSlab.tax - newRebate - newRebateMarginalRelief);
  const newSurcharge = computeSurchargeWithMarginalRelief(
    newTaxableIncome,
    newTaxAfterRebate,
    'new',
    (inc) => computeSlabTaxNewRegimeFY2627(inc).tax
  );
  const newCess = (newTaxAfterRebate + newSurcharge.finalSurcharge) * 0.04;
  const newTotalTax = newTaxAfterRebate + newSurcharge.finalSurcharge + newCess;

  const newRegime: RegimeTaxResult = {
    regime: 'new',
    grossTotalIncome,
    standardDeduction: newStdDed,
    hraExemption: 0,
    chapterViADeductions: 0,
    totalDeductions: newStdDed,
    taxableIncome: newTaxableIncome,
    slabTax: newSlab.tax,
    rebateAmount: newRebate,
    rebateMarginalRelief: newRebateMarginalRelief,
    taxAfterRebate: newTaxAfterRebate,
    surchargeRate: newSurcharge.rate,
    surchargeBeforeRelief: newSurcharge.beforeRelief,
    surchargeMarginalRelief: newSurcharge.marginalRelief,
    surchargeFinal: newSurcharge.finalSurcharge,
    healthAndEducationCess: newCess,
    totalTaxPayable: newTotalTax,
    effectiveTaxRate: grossTotalIncome > 0 ? (newTotalTax / grossTotalIncome) * 100 : 0,
    slabBreakdown: newSlab.breakdown,
  };

  // --- OLD TAX REGIME ---
  const oldStdDed = input.isSalaried ? Math.min(grossSalary, 50_000) : 0;
  const hraExemptionComputed = input.isSalaried ? calculateHraExemption(input.hra) : 0;
  const capped80C = Math.min(Math.max(0, input.deduction80C), 150_000);
  const capped80D = Math.max(0, input.deduction80D);
  const capped80CCD1B = Math.min(Math.max(0, input.deduction80CCD1B), 50_000);
  const capped24b = Math.min(Math.max(0, input.homeLoanInterest24b), 200_000);
  const otherDed = Math.max(0, input.otherOldDeductions);

  const chapterViADeductions = capped80C + capped80D + capped80CCD1B + capped24b + otherDed;
  const oldTotalDeductions = oldStdDed + hraExemptionComputed + chapterViADeductions;
  const oldTaxableIncome = Math.max(0, grossTotalIncome - oldTotalDeductions);

  const oldSlab = computeSlabTaxOldRegime(oldTaxableIncome, input.ageGroup, input.residentialStatus);
  let oldRebate = 0;
  if (!isNri && oldTaxableIncome <= 500_000) {
    oldRebate = Math.min(oldSlab.tax, 12_500);
  }
  const oldTaxAfterRebate = Math.max(0, oldSlab.tax - oldRebate);
  const oldSurcharge = computeSurchargeWithMarginalRelief(
    oldTaxableIncome,
    oldTaxAfterRebate,
    'old',
    (inc) => computeSlabTaxOldRegime(inc, input.ageGroup, input.residentialStatus).tax
  );
  const oldCess = (oldTaxAfterRebate + oldSurcharge.finalSurcharge) * 0.04;
  const oldTotalTax = oldTaxAfterRebate + oldSurcharge.finalSurcharge + oldCess;

  const oldRegime: RegimeTaxResult = {
    regime: 'old',
    grossTotalIncome,
    standardDeduction: oldStdDed,
    hraExemption: hraExemptionComputed,
    chapterViADeductions,
    totalDeductions: oldTotalDeductions,
    taxableIncome: oldTaxableIncome,
    slabTax: oldSlab.tax,
    rebateAmount: oldRebate,
    rebateMarginalRelief: 0,
    taxAfterRebate: oldTaxAfterRebate,
    surchargeRate: oldSurcharge.rate,
    surchargeBeforeRelief: oldSurcharge.beforeRelief,
    surchargeMarginalRelief: oldSurcharge.marginalRelief,
    surchargeFinal: oldSurcharge.finalSurcharge,
    healthAndEducationCess: oldCess,
    totalTaxPayable: oldTotalTax,
    effectiveTaxRate: grossTotalIncome > 0 ? (oldTotalTax / grossTotalIncome) * 100 : 0,
    slabBreakdown: oldSlab.breakdown,
  };

  let recommendedRegime: 'new' | 'old' | 'equal' = 'equal';
  let taxSavings = 0;
  if (newTotalTax < oldTotalTax - 0.5) {
    recommendedRegime = 'new';
    taxSavings = oldTotalTax - newTotalTax;
  } else if (oldTotalTax < newTotalTax - 0.5) {
    recommendedRegime = 'old';
    taxSavings = newTotalTax - oldTotalTax;
  }

  // NRI Summary
  const nroTdsBase30Percent = isNri ? nroInterest * 0.3 : 0;
  const applicableSurchargeRate = newRegime.surchargeRate;
  const nroTdsWithSurchargeAndCess = isNri
    ? nroTdsBase30Percent * (1 + applicableSurchargeRate / 100) * 1.04
    : 0;

  const nriSummary: NriSpecificSummary = {
    isNri,
    section157RebateAllowed: !isNri,
    nroInterestTaxable: nroInterest,
    nroTdsBase30Percent,
    nroTdsWithSurchargeAndCess,
    nreInterestExempt: isNri ? nreInterest : 0,
    dtaaReliefEligible: isNri && (nroInterest > 0 || otherIncome > 0),
    dtaaNote: isNri
      ? 'NRIs residing in DTAA treaty countries (e.g., US, UK, UAE, Singapore, Canada) can claim lower NRO interest TDS (typically 10%–15%) by submitting a Tax Residency Certificate (TRC) & Form 10F.'
      : 'DTAA NRI withholding rules apply only when Residential Status is set to Non-Resident (NRI).',
  };

  return {
    newRegime,
    oldRegime,
    recommendedRegime,
    taxSavings,
    hraExemptionComputed,
    nriSummary,
  };
}
