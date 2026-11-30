export type SipFrequency = 'monthly' | 'quarterly';
export type StepUpType = 'none' | 'percent' | 'fixed';

export interface SipInput {
  sipAmount: number;
  frequency: SipFrequency;
  lumpsumAmount: number;
  expectedAnnualReturn: number; // % p.a.
  tenureYears: number;
  stepUpType: StepUpType;
  stepUpValue: number; // % per year or fixed INR per year
  inflationRate: number; // % p.a.
  applyInflationAdjustment: boolean;
  applyLtcgTax: boolean;
}

export interface SipYearRow {
  year: number;
  investedAmount: number;
  corpusNominal: number;
  corpusReal: number;
  estimatedGain: number;
}

export interface SipResult {
  totalInvested: number;
  lumpsumInvested: number;
  sipInvested: number;
  estimatedReturns: number;
  nominalCorpus: number;
  realCorpus: number;
  ltcgExemptionApplied: number;
  taxableLtcg: number;
  estimatedLtcgTax: number;
  postTaxCorpus: number;
  postTaxRealCorpus: number;
  wealthMultiplier: number;
  yearlyBreakdown: SipYearRow[];
}

export const EQUITY_LTCG_EXEMPTION_INR = 125_000;
export const EQUITY_LTCG_TAX_RATE = 0.125; // 12.5%

export function calculateSip(input: SipInput): SipResult {
  const initialSip = Math.max(0, input.sipAmount);
  const lumpsum = Math.max(0, input.lumpsumAmount);
  const annualReturn = Math.max(0, input.expectedAnnualReturn);
  const tenureYears = Math.max(1, Math.min(50, Math.round(input.tenureYears)));
  const inflationRate = Math.max(0, input.inflationRate);
  const stepUpValue = Math.max(0, input.stepUpValue);

  const monthlyRate = annualReturn / 12 / 100;
  let currentBalance = lumpsum;
  let totalSipInvested = 0;
  let currentSip = initialSip;

  const yearlyBreakdown: SipYearRow[] = [];

  for (let year = 1; year <= tenureYears; year++) {
    if (year > 1) {
      if (input.stepUpType === 'percent') {
        currentSip = currentSip * (1 + stepUpValue / 100);
      } else if (input.stepUpType === 'fixed') {
        currentSip = currentSip + stepUpValue;
      }
    }

    for (let m = 1; m <= 12; m++) {
      const isContributionMonth =
        input.frequency === 'monthly' || (input.frequency === 'quarterly' && (m - 1) % 3 === 0);

      if (isContributionMonth) {
        currentBalance += currentSip;
        totalSipInvested += currentSip;
      }
      // Compound at end of month (SIP invested at beginning of period)
      currentBalance *= 1 + monthlyRate;
    }

    const totalInvestedSoFar = lumpsum + totalSipInvested;
    const inflationFactor = Math.pow(1 + inflationRate / 100, year);
    const corpusReal = currentBalance / inflationFactor;

    yearlyBreakdown.push({
      year,
      investedAmount: totalInvestedSoFar,
      corpusNominal: currentBalance,
      corpusReal,
      estimatedGain: Math.max(0, currentBalance - totalInvestedSoFar),
    });
  }

  const totalInvested = lumpsum + totalSipInvested;
  const nominalCorpus = currentBalance;
  const estimatedReturns = Math.max(0, nominalCorpus - totalInvested);

  const totalInflationFactor = Math.pow(1 + inflationRate / 100, tenureYears);
  const realCorpus = nominalCorpus / totalInflationFactor;

  const ltcgExemptionApplied = Math.min(estimatedReturns, EQUITY_LTCG_EXEMPTION_INR);
  const taxableLtcg = Math.max(0, estimatedReturns - EQUITY_LTCG_EXEMPTION_INR);
  const estimatedLtcgTax = taxableLtcg * EQUITY_LTCG_TAX_RATE;
  const postTaxCorpus = nominalCorpus - estimatedLtcgTax;
  const postTaxRealCorpus = postTaxCorpus / totalInflationFactor;

  const wealthMultiplier = totalInvested > 0 ? nominalCorpus / totalInvested : 0;

  return {
    totalInvested,
    lumpsumInvested: lumpsum,
    sipInvested: totalSipInvested,
    estimatedReturns,
    nominalCorpus,
    realCorpus,
    ltcgExemptionApplied,
    taxableLtcg,
    estimatedLtcgTax,
    postTaxCorpus,
    postTaxRealCorpus,
    wealthMultiplier,
    yearlyBreakdown,
  };
}
