export type AgeGroup = 'below_60' | 'senior_60_80' | 'super_senior_80_plus';
export type ResidentialTaxStatus = 'resident' | 'nri';

export interface DtaaCountryPreset {
  code: string;
  name: string;
  interestRate: number; // % flat (no surcharge or cess under treaty)
}

export const DTAA_COUNTRY_PRESETS: DtaaCountryPreset[] = [
  { code: 'US', name: 'United States (USA)', interestRate: 15 },
  { code: 'UK', name: 'United Kingdom (UK)', interestRate: 15 },
  { code: 'UAE', name: 'United Arab Emirates (UAE)', interestRate: 12.5 },
  { code: 'SG', name: 'Singapore', interestRate: 15 },
  { code: 'CA', name: 'Canada', interestRate: 15 },
  { code: 'AU', name: 'Australia', interestRate: 15 },
  { code: 'DE', name: 'Germany', interestRate: 10 },
  { code: 'NL', name: 'Netherlands', interestRate: 10 },
  { code: 'CUSTOM', name: 'Other Treaty Country (Custom %)', interestRate: 15 },
];

export interface HraInput {
  basicPlusDa: number;
  hraReceived: number;
  annualRentPaid: number;
  isMetroCity: boolean;
}

export interface SpecialRateIncomeInput {
  stcgEquity20: number; // Listed equity / equity MF STCG (20% flat)
  ltcgEquity12_5: number; // Listed equity / equity MF LTCG (12.5% above ₹1.25L exemption)
  ltcgOther12_5: number; // Property / Gold / Unlisted LTCG (12.5% flat, no indexation)
  vdaCrypto30: number; // Crypto / Virtual Digital Assets (30% flat, no deductions)
  winnings30: number; // Lottery / Online Gaming / Crossword winnings (30% flat)
}

export interface DtaaInput {
  enabled: boolean;
  countryCode: string;
  treatyInterestRate: number; // % flat treaty rate on NRO interest (no surcharge/cess)
}

export interface IncomeTaxInput {
  grossSalary: number;
  otherIncome: number; // Interest, rental, freelance, etc.
  nroInterestIncome: number; // Relevant when NRI
  nreInterestIncome: number; // Exempt when NRI
  isSalaried: boolean;
  ageGroup: AgeGroup;
  residentialStatus: ResidentialTaxStatus;
  // Flat / Special-Rate Incomes (optional for backward compatibility)
  specialIncome?: SpecialRateIncomeInput;
  // DTAA Treaty Settings for NRI NRO Interest
  dtaa?: DtaaInput;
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

export interface SpecialTaxBreakdown {
  stcgEquityTax: number;
  ltcgEquityExemption: number;
  ltcgEquityTax: number;
  ltcgOtherTax: number;
  vdaCryptoTax: number;
  winningsTax: number;
  totalSpecialIncome: number;
  totalCappedSurchargeSpecialTax: number; // STCG 20% + LTCG 12.5% (surcharge capped at 15%)
  totalUncappedSurchargeSpecialTax: number; // VDA 30% + Winnings 30%
  totalSpecialRateTax: number;
}

export interface RegimeTaxResult {
  regime: 'new' | 'old';
  grossTotalIncome: number;
  normalGrossIncome: number;
  specialRateIncome: number;
  standardDeduction: number;
  hraExemption: number;
  chapterViADeductions: number;
  totalDeductions: number;
  taxableNormalIncome: number;
  taxableIncome: number;
  slabTax: number;
  specialRateTax: number;
  dtaaFlatNroTax: number; // Flat treaty tax if DTAA is more beneficial than slab for NRO interest
  dtaaTaxSaved: number;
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
  section156RebateAllowed: boolean;
  nroInterestTaxable: number;
  nroTdsBase30Percent: number;
  nroTdsWithSurchargeAndCess: number;
  dtaaEnabled: boolean;
  dtaaCountryName: string;
  dtaaRatePercent: number;
  nroTdsWithDtaa: number;
  nroTdsSavedByDtaa: number;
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
  specialTaxBreakdown: SpecialTaxBreakdown;
  nriSummary: NriSpecificSummary;
}

export const EQUITY_LTCG_EXEMPTION_INR = 125_000;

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

export function computeSpecialRateTaxes(special?: SpecialRateIncomeInput): SpecialTaxBreakdown {
  const stcgEq = Math.max(0, special?.stcgEquity20 ?? 0);
  const ltcgEq = Math.max(0, special?.ltcgEquity12_5 ?? 0);
  const ltcgOther = Math.max(0, special?.ltcgOther12_5 ?? 0);
  const vda = Math.max(0, special?.vdaCrypto30 ?? 0);
  const winnings = Math.max(0, special?.winnings30 ?? 0);

  const stcgEquityTax = stcgEq * 0.2;
  const ltcgEquityExemption = Math.min(ltcgEq, EQUITY_LTCG_EXEMPTION_INR);
  const ltcgEquityTax = Math.max(0, ltcgEq - EQUITY_LTCG_EXEMPTION_INR) * 0.125;
  const ltcgOtherTax = ltcgOther * 0.125;
  const vdaCryptoTax = vda * 0.3;
  const winningsTax = winnings * 0.3;

  const totalSpecialIncome = stcgEq + ltcgEq + ltcgOther + vda + winnings;
  const totalCappedSurchargeSpecialTax = stcgEquityTax + ltcgEquityTax + ltcgOtherTax;
  const totalUncappedSurchargeSpecialTax = vdaCryptoTax + winningsTax;
  const totalSpecialRateTax = totalCappedSurchargeSpecialTax + totalUncappedSurchargeSpecialTax;

  return {
    stcgEquityTax,
    ltcgEquityExemption,
    ltcgEquityTax,
    ltcgOtherTax,
    vdaCryptoTax,
    winningsTax,
    totalSpecialIncome,
    totalCappedSurchargeSpecialTax,
    totalUncappedSurchargeSpecialTax,
    totalSpecialRateTax,
  };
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

function getSurchargeRate(totalTaxableIncome: number, regime: 'new' | 'old'): number {
  if (totalTaxableIncome > 50_000_000) return regime === 'new' ? 25 : 37;
  if (totalTaxableIncome > 20_000_000) return 25;
  if (totalTaxableIncome > 10_000_000) return 15;
  if (totalTaxableIncome > 5_000_000) return 10;
  return 0;
}

function computeSurchargeWithCapAndMarginalRelief(
  totalTaxableIncome: number,
  normalAndUncappedTax: number,
  cappedCapitalGainsTax: number,
  regime: 'new' | 'old',
  baseTaxAtThresholdFn: (inc: number) => number
): { rate: number; beforeRelief: number; marginalRelief: number; finalSurcharge: number } {
  const rate = getSurchargeRate(totalTaxableIncome, regime);
  const totalBaseTax = normalAndUncappedTax + cappedCapitalGainsTax;
  if (rate === 0 || totalBaseTax <= 0) {
    return { rate: 0, beforeRelief: 0, marginalRelief: 0, finalSurcharge: 0 };
  }

  // Capital gains (STCG 20% & LTCG 12.5%) surcharge is strictly capped at 15%
  const cgSurchargeRate = Math.min(rate, 15);
  const beforeRelief =
    (normalAndUncappedTax * rate) / 100 + (cappedCapitalGainsTax * cgSurchargeRate) / 100;

  let threshold = 0;
  let prevRate = 0;
  if (totalTaxableIncome > 50_000_000 && regime === 'old') {
    threshold = 50_000_000;
    prevRate = 25;
  } else if (totalTaxableIncome > 20_000_000) {
    threshold = 20_000_000;
    prevRate = 15;
  } else if (totalTaxableIncome > 10_000_000) {
    threshold = 10_000_000;
    prevRate = 10;
  } else if (totalTaxableIncome > 5_000_000) {
    threshold = 5_000_000;
    prevRate = 0;
  }

  const taxAtThreshold = baseTaxAtThresholdFn(threshold) * (1 + prevRate / 100);
  const totalWithSurcharge = totalBaseTax + beforeRelief;
  const excessIncome = totalTaxableIncome - threshold;
  const maxAllowedTax = taxAtThreshold + excessIncome;

  let marginalRelief = 0;
  if (totalWithSurcharge > maxAllowedTax) {
    marginalRelief = totalWithSurcharge - maxAllowedTax;
  }

  const finalSurcharge = Math.max(0, beforeRelief - marginalRelief);
  return { rate, beforeRelief, marginalRelief, finalSurcharge };
}

function evaluateRegime(params: {
  regime: 'new' | 'old';
  normalGrossIncome: number;
  nroInterest: number;
  standardDeduction: number;
  hraExemption: number;
  chapterViADeductions: number;
  specialTax: SpecialTaxBreakdown;
  isNri: boolean;
  ageGroup: AgeGroup;
  residentialStatus: ResidentialTaxStatus;
  dtaaEnabled: boolean;
  dtaaRatePercent: number;
}): RegimeTaxResult {
  const {
    regime,
    normalGrossIncome,
    nroInterest,
    standardDeduction,
    hraExemption,
    chapterViADeductions,
    specialTax,
    isNri,
    ageGroup,
    residentialStatus,
    dtaaEnabled,
    dtaaRatePercent,
  } = params;

  const totalDeductions = standardDeduction + hraExemption + chapterViADeductions;
  const grossTotalIncome = normalGrossIncome + specialTax.totalSpecialIncome;

  const computeDomesticOnly = (normalGrossForSlab: number, flatDtaaNroTax: number) => {
    const taxableNormal = Math.max(0, normalGrossForSlab - totalDeductions);
    const totalTaxable = taxableNormal + specialTax.totalSpecialIncome;

    const slabRes =
      regime === 'new'
        ? computeSlabTaxNewRegimeFY2627(taxableNormal)
        : computeSlabTaxOldRegime(taxableNormal, ageGroup, residentialStatus);

    // Rebate (Section 156, ITA 2025 / old 87A) applies ONLY to normal slab-rate tax for Residents,
    // NEVER to special-rate / flat-rate income (capital gains, VDA, winnings).
    let rebateAmount = 0;
    let rebateMarginalRelief = 0;
    if (!isNri) {
      if (regime === 'new') {
        if (taxableNormal <= 1_200_000) {
          rebateAmount = Math.min(slabRes.tax, 60_000);
        } else {
          const excessOver12L = taxableNormal - 1_200_000;
          if (slabRes.tax > excessOver12L) {
            rebateMarginalRelief = slabRes.tax - excessOver12L;
          }
        }
      } else if (taxableNormal <= 500_000) {
        rebateAmount = Math.min(slabRes.tax, 12_500);
      }
    }

    const slabTaxAfterRebate = Math.max(0, slabRes.tax - rebateAmount - rebateMarginalRelief);
    const normalAndUncappedTax = slabTaxAfterRebate + specialTax.totalUncappedSurchargeSpecialTax;
    const taxAfterRebate = slabTaxAfterRebate + specialTax.totalSpecialRateTax;

    const surcharge = computeSurchargeWithCapAndMarginalRelief(
      totalTaxable,
      normalAndUncappedTax,
      specialTax.totalCappedSurchargeSpecialTax,
      regime,
      (inc) =>
        regime === 'new'
          ? computeSlabTaxNewRegimeFY2627(inc).tax
          : computeSlabTaxOldRegime(inc, ageGroup, residentialStatus).tax
    );

    // Cess @ 4% applies to domestic slab + special tax + surcharge (NOT on flat DTAA treaty tax)
    const cess = (taxAfterRebate + surcharge.finalSurcharge) * 0.04;
    const totalPayable = taxAfterRebate + surcharge.finalSurcharge + cess + flatDtaaNroTax;

    return {
      taxableNormal,
      totalTaxable,
      slabRes,
      rebateAmount,
      rebateMarginalRelief,
      taxAfterRebate,
      surcharge,
      cess,
      totalPayable,
      flatDtaaNroTax,
    };
  };

  // Option A: Domestic law (NRO interest taxed under normal slabs + surcharge + cess)
  const domestic = computeDomesticOnly(normalGrossIncome, 0);

  // Option B: If NRI + DTAA enabled + NRO interest > 0, test taxing NRO interest at flat treaty rate (no surcharge/cess)
  let chosen = domestic;
  let dtaaTaxSaved = 0;

  if (isNri && dtaaEnabled && nroInterest > 0) {
    const flatTreatyTax = (nroInterest * Math.max(0, dtaaRatePercent)) / 100;
    const withDtaa = computeDomesticOnly(Math.max(0, normalGrossIncome - nroInterest), flatTreatyTax);
    if (withDtaa.totalPayable < domestic.totalPayable) {
      dtaaTaxSaved = domestic.totalPayable - withDtaa.totalPayable;
      chosen = withDtaa;
    }
  }

  return {
    regime,
    grossTotalIncome,
    normalGrossIncome,
    specialRateIncome: specialTax.totalSpecialIncome,
    standardDeduction,
    hraExemption,
    chapterViADeductions,
    totalDeductions,
    taxableNormalIncome: chosen.taxableNormal,
    taxableIncome: chosen.totalTaxable + (chosen.flatDtaaNroTax > 0 ? nroInterest : 0),
    slabTax: chosen.slabRes.tax,
    specialRateTax: specialTax.totalSpecialRateTax,
    dtaaFlatNroTax: chosen.flatDtaaNroTax,
    dtaaTaxSaved,
    rebateAmount: chosen.rebateAmount,
    rebateMarginalRelief: chosen.rebateMarginalRelief,
    taxAfterRebate: chosen.taxAfterRebate,
    surchargeRate: chosen.surcharge.rate,
    surchargeBeforeRelief: chosen.surcharge.beforeRelief,
    surchargeMarginalRelief: chosen.surcharge.marginalRelief,
    surchargeFinal: chosen.surcharge.finalSurcharge,
    healthAndEducationCess: chosen.cess,
    totalTaxPayable: chosen.totalPayable,
    effectiveTaxRate: grossTotalIncome > 0 ? (chosen.totalPayable / grossTotalIncome) * 100 : 0,
    slabBreakdown: chosen.slabRes.breakdown,
  };
}

export function calculateIncomeTaxFY2627(input: IncomeTaxInput): IncomeTaxComparisonResult {
  const grossSalary = Math.max(0, input.grossSalary);
  const otherIncome = Math.max(0, input.otherIncome);
  const nroInterest = Math.max(0, input.nroInterestIncome);
  const nreInterest = Math.max(0, input.nreInterestIncome);
  const isNri = input.residentialStatus === 'nri';

  const specialTaxBreakdown = computeSpecialRateTaxes(input.specialIncome);
  const normalGrossIncome = grossSalary + otherIncome + nroInterest;

  const dtaaEnabled = Boolean(isNri && input.dtaa?.enabled);
  const dtaaRatePercent = Math.max(0, Math.min(30, input.dtaa?.treatyInterestRate ?? 15));
  const dtaaCountryPreset =
    DTAA_COUNTRY_PRESETS.find((c) => c.code === input.dtaa?.countryCode) ?? DTAA_COUNTRY_PRESETS[0];

  // --- NEW TAX REGIME (FY 2026-27 / Income-tax Act, 2025) ---
  const newStdDed = input.isSalaried ? Math.min(grossSalary, 75_000) : 0;
  const newRegime = evaluateRegime({
    regime: 'new',
    normalGrossIncome,
    nroInterest,
    standardDeduction: newStdDed,
    hraExemption: 0,
    chapterViADeductions: 0,
    specialTax: specialTaxBreakdown,
    isNri,
    ageGroup: input.ageGroup,
    residentialStatus: input.residentialStatus,
    dtaaEnabled,
    dtaaRatePercent,
  });

  // --- OLD TAX REGIME ---
  const oldStdDed = input.isSalaried ? Math.min(grossSalary, 50_000) : 0;
  const hraExemptionComputed = input.isSalaried ? calculateHraExemption(input.hra) : 0;
  const capped80C = Math.min(Math.max(0, input.deduction80C), 150_000);
  const capped80D = Math.max(0, input.deduction80D);
  const capped80CCD1B = Math.min(Math.max(0, input.deduction80CCD1B), 50_000);
  const capped24b = Math.min(Math.max(0, input.homeLoanInterest24b), 200_000);
  const otherDed = Math.max(0, input.otherOldDeductions);
  const chapterViADeductions = capped80C + capped80D + capped80CCD1B + capped24b + otherDed;

  const oldRegime = evaluateRegime({
    regime: 'old',
    normalGrossIncome,
    nroInterest,
    standardDeduction: oldStdDed,
    hraExemption: hraExemptionComputed,
    chapterViADeductions,
    specialTax: specialTaxBreakdown,
    isNri,
    ageGroup: input.ageGroup,
    residentialStatus: input.residentialStatus,
    dtaaEnabled,
    dtaaRatePercent,
  });

  let recommendedRegime: 'new' | 'old' | 'equal' = 'equal';
  let taxSavings = 0;
  if (newRegime.totalTaxPayable < oldRegime.totalTaxPayable - 0.5) {
    recommendedRegime = 'new';
    taxSavings = oldRegime.totalTaxPayable - newRegime.totalTaxPayable;
  } else if (oldRegime.totalTaxPayable < newRegime.totalTaxPayable - 0.5) {
    recommendedRegime = 'old';
    taxSavings = newRegime.totalTaxPayable - oldRegime.totalTaxPayable;
  }

  // NRI TDS & DTAA Summary
  const nroTdsBase30Percent = isNri ? nroInterest * 0.3 : 0;
  const applicableSurchargeRate = newRegime.surchargeRate;
  const nroTdsWithSurchargeAndCess = isNri
    ? nroTdsBase30Percent * (1 + applicableSurchargeRate / 100) * 1.04
    : 0;
  // Treaty rate applies flat without surcharge or 4% cess
  const nroTdsWithDtaa =
    isNri && dtaaEnabled ? (nroInterest * dtaaRatePercent) / 100 : nroTdsWithSurchargeAndCess;
  const nroTdsSavedByDtaa = Math.max(0, nroTdsWithSurchargeAndCess - nroTdsWithDtaa);

  const nriSummary: NriSpecificSummary = {
    isNri,
    section156RebateAllowed: !isNri,
    nroInterestTaxable: nroInterest,
    nroTdsBase30Percent,
    nroTdsWithSurchargeAndCess,
    dtaaEnabled,
    dtaaCountryName: dtaaCountryPreset.name,
    dtaaRatePercent,
    nroTdsWithDtaa,
    nroTdsSavedByDtaa,
    nreInterestExempt: isNri ? nreInterest : 0,
    dtaaReliefEligible: isNri && (nroInterest > 0 || otherIncome > 0),
    dtaaNote: isNri
      ? dtaaEnabled
        ? `DTAA (${dtaaCountryPreset.name} @ ${dtaaRatePercent}% flat, no surcharge/cess) applied where beneficial. Submit a valid Tax Residency Certificate (TRC) and Form 41 (formerly Form 10F) to your bank each tax year.`
        : 'Enable DTAA Treaty Relief above to model lower NRO interest tax/TDS (typically 10%–15% flat, no cess) with a TRC & Form 41 (formerly Form 10F).'
      : 'DTAA NRI withholding rules apply only when Residential Status is set to Non-Resident (NRI).',
  };

  return {
    newRegime,
    oldRegime,
    recommendedRegime,
    taxSavings,
    hraExemptionComputed,
    specialTaxBreakdown,
    nriSummary,
  };
}
