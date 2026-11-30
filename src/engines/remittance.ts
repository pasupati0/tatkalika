export type CurrencyCode = 'USD' | 'EUR' | 'GBP' | 'AED' | 'SGD' | 'CAD' | 'AUD';

export interface CurrencyMeta {
  code: CurrencyCode;
  name: string;
  symbol: string;
  defaultInrRate: number; // Realistic 2026 offline preset (1 FX = X INR)
}

export const SUPPORTED_CURRENCIES: CurrencyMeta[] = [
  { code: 'USD', name: 'US Dollar', symbol: '$', defaultInrRate: 86.5 },
  { code: 'EUR', name: 'Euro', symbol: '€', defaultInrRate: 93.8 },
  { code: 'GBP', name: 'British Pound', symbol: '£', defaultInrRate: 110.2 },
  { code: 'AED', name: 'UAE Dirham', symbol: 'د.إ', defaultInrRate: 23.55 },
  { code: 'SGD', name: 'Singapore Dollar', symbol: 'S$', defaultInrRate: 64.4 },
  { code: 'CAD', name: 'Canadian Dollar', symbol: 'C$', defaultInrRate: 61.2 },
  { code: 'AUD', name: 'Australian Dollar', symbol: 'A$', defaultInrRate: 55.8 },
];

export type RemittancePurpose =
  | 'education_loan'
  | 'education_self_or_medical'
  | 'overseas_tour'
  | 'other_lrs';

export type ConversionDirection = 'inr_to_fx' | 'fx_to_inr';

export interface RemittanceInput {
  amount: number;
  direction: ConversionDirection;
  currency: CurrencyCode;
  interbankRateInr: number; // 1 unit of FX in INR
  usdInrRate: number; // Used to track RBI $250,000 LRS limit
  bankMarkupPercent: number; // e.g. 1.5%
  wireFeeInr: number; // Bank SWIFT/wire charge (before 18% GST)
  purpose: RemittancePurpose;
  priorFyRemittanceInr: number; // Cumulative LRS remitted earlier in same FY (INR)
  priorFyLrsUsedUsd: number; // Cumulative LRS used earlier in same FY (USD)
}

export interface RemittanceResult {
  grossInrAmount: number; // INR converted at interbank rate
  fxAmount: number;
  effectiveBankRateInr: number;
  bankMarkupCostInr: number;
  wireFeeInr: number;
  wireFeeGstInr: number;
  forexConversionGstInr: number; // Rule 32(2)(b) CGST slabbed GST
  tcsRateApplied: number;
  tcsTaxableAmountInr: number;
  tcsAmountInr: number;
  totalCashOutflowInr: number;
  effectiveCostPercent: number;
  // LRS Cap Tracking ($250,000 per PAN per FY)
  currentRemittanceUsd: number;
  totalFyLrsUsedUsd: number;
  lrsRemainingUsd: number;
  exceedsLrsCap: boolean;
}

export const RBI_LRS_CAP_USD = 250_000;
export const TCS_EXEMPTION_THRESHOLD_INR = 1_000_000; // ₹10,00,000 w.e.f. 1 April 2026

/**
 * Rule 32(2)(b) CGST Rules — Slabbed 18% GST on Foreign Currency Conversion:
 * - Up to ₹1,00,000: 1% of gross amount (min ₹250) -> 18% GST = 0.18% (min ₹45)
 * - ₹1,00,001 to ₹10,00,000: ₹1,000 + 0.5% above ₹1L -> 18% GST = ₹180 + 0.09%
 * - Above ₹10,00,000: ₹5,500 + 0.1% above ₹10L (max deemed value ₹60,000) -> 18% GST = ₹990 + 0.018% (capped at ₹10,800)
 */
export function calculateRule32ForexGst(grossInr: number): number {
  const amt = Math.max(0, grossInr);
  if (amt === 0) return 0;

  let deemedValue: number;
  if (amt <= 100_000) {
    deemedValue = Math.max(250, amt * 0.01);
  } else if (amt <= 1_000_000) {
    deemedValue = 1_000 + (amt - 100_000) * 0.005;
  } else {
    deemedValue = Math.min(60_000, 5_500 + (amt - 1_000_000) * 0.001);
  }
  return deemedValue * 0.18;
}

/**
 * Section 394(1), Income-tax Act, 2025 (Finance Act 2026 — w.e.f. 1 April 2026):
 * - Education via Sec 80E Loan: 0%
 * - Self-Funded Education or Medical Treatment: 0% up to ₹10L, 2% above ₹10L
 * - Overseas Tour Package: 2% from ₹1 (no threshold)
 * - Investments, Gifts, Property & Other LRS: 0% up to ₹10L, 20% above ₹10L
 */
export function calculateLrsTcsFY2627(
  currentInr: number,
  priorFyInr: number,
  purpose: RemittancePurpose
): { rate: number; taxableAmount: number; tcsAmount: number } {
  const amt = Math.max(0, currentInr);
  const prior = Math.max(0, priorFyInr);

  if (amt === 0 || purpose === 'education_loan') {
    return { rate: 0, taxableAmount: 0, tcsAmount: 0 };
  }

  if (purpose === 'overseas_tour') {
    return {
      rate: 2,
      taxableAmount: amt,
      tcsAmount: amt * 0.02,
    };
  }

  const rate = purpose === 'education_self_or_medical' ? 2 : 20;
  const remainingFreeLimit = Math.max(0, TCS_EXEMPTION_THRESHOLD_INR - prior);
  const taxableAmount = Math.max(0, amt - remainingFreeLimit);
  const tcsAmount = (taxableAmount * rate) / 100;

  return {
    rate: taxableAmount > 0 ? rate : 0,
    taxableAmount,
    tcsAmount,
  };
}

export function calculateRemittance(input: RemittanceInput): RemittanceResult {
  const amount = Math.max(0, input.amount);
  const interbankRate = Math.max(0.01, input.interbankRateInr);
  const usdRate = Math.max(0.01, input.usdInrRate);
  const markupPct = Math.max(0, input.bankMarkupPercent);
  const wireFeeInr = Math.max(0, input.wireFeeInr);

  const effectiveBankRateInr = interbankRate * (1 + markupPct / 100);

  let fxAmount: number;
  let grossInrAmount: number;
  let bankMarkupCostInr: number;

  if (input.direction === 'fx_to_inr') {
    // User wants to send `amount` units of FX abroad
    fxAmount = amount;
    grossInrAmount = fxAmount * interbankRate;
    bankMarkupCostInr = fxAmount * (effectiveBankRateInr - interbankRate);
  } else {
    // User enters INR budget to convert at bank rate
    const inrConverted = amount;
    fxAmount = inrConverted / effectiveBankRateInr;
    grossInrAmount = fxAmount * interbankRate;
    bankMarkupCostInr = inrConverted - grossInrAmount;
  }

  const totalConvertedInrWithMarkup = grossInrAmount + bankMarkupCostInr;
  const forexConversionGstInr = calculateRule32ForexGst(totalConvertedInrWithMarkup);
  const wireFeeGstInr = wireFeeInr * 0.18;

  const tcs = calculateLrsTcsFY2627(
    totalConvertedInrWithMarkup,
    input.priorFyRemittanceInr,
    input.purpose
  );

  const totalCashOutflowInr =
    totalConvertedInrWithMarkup +
    wireFeeInr +
    wireFeeGstInr +
    forexConversionGstInr +
    tcs.tcsAmount;

  const nonRecoverableFees = bankMarkupCostInr + wireFeeInr + wireFeeGstInr + forexConversionGstInr;
  const effectiveCostPercent =
    grossInrAmount > 0 ? (nonRecoverableFees / grossInrAmount) * 100 : 0;

  const currentRemittanceUsd = grossInrAmount / usdRate;
  const totalFyLrsUsedUsd = Math.max(0, input.priorFyLrsUsedUsd) + currentRemittanceUsd;
  const lrsRemainingUsd = Math.max(0, RBI_LRS_CAP_USD - totalFyLrsUsedUsd);
  const exceedsLrsCap = totalFyLrsUsedUsd > RBI_LRS_CAP_USD;

  return {
    grossInrAmount,
    fxAmount,
    effectiveBankRateInr,
    bankMarkupCostInr,
    wireFeeInr,
    wireFeeGstInr,
    forexConversionGstInr,
    tcsRateApplied: tcs.rate,
    tcsTaxableAmountInr: tcs.taxableAmount,
    tcsAmountInr: tcs.tcsAmount,
    totalCashOutflowInr,
    effectiveCostPercent,
    currentRemittanceUsd,
    totalFyLrsUsedUsd,
    lrsRemainingUsd,
    exceedsLrsCap,
  };
}
