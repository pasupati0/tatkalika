import { describe, it, expect } from 'vitest';
import { calculateSip } from '../sip';

describe('SIP Engine (SEBI Wealth Modeler)', () => {
  it('calculates standard monthly SIP corpus and 12.5% LTCG tax above ₹1.25L', () => {
    const res = calculateSip({
      sipAmount: 10_000,
      frequency: 'monthly',
      lumpsumAmount: 0,
      expectedAnnualReturn: 12,
      tenureYears: 10,
      stepUpType: 'none',
      stepUpValue: 0,
      inflationRate: 6,
      applyInflationAdjustment: true,
      applyLtcgTax: true,
    });
    expect(res.totalInvested).toBe(1_200_000);
    expect(res.nominalCorpus).toBeGreaterThan(2_300_000);
    expect(res.ltcgExemptionApplied).toBe(125_000);
    expect(res.estimatedLtcgTax).toBeCloseTo((res.estimatedReturns - 125_000) * 0.125, 2);
    expect(res.realCorpus).toBeLessThan(res.nominalCorpus);
  });

  it('models annual percentage step-up SIP accurately', () => {
    const flat = calculateSip({
      sipAmount: 10_000,
      frequency: 'monthly',
      lumpsumAmount: 0,
      expectedAnnualReturn: 12,
      tenureYears: 10,
      stepUpType: 'none',
      stepUpValue: 0,
      inflationRate: 6,
      applyInflationAdjustment: false,
      applyLtcgTax: false,
    });
    const stepUp = calculateSip({
      sipAmount: 10_000,
      frequency: 'monthly',
      lumpsumAmount: 0,
      expectedAnnualReturn: 12,
      tenureYears: 10,
      stepUpType: 'percent',
      stepUpValue: 10,
      inflationRate: 6,
      applyInflationAdjustment: false,
      applyLtcgTax: false,
    });
    expect(stepUp.totalInvested).toBeGreaterThan(flat.totalInvested);
    expect(stepUp.nominalCorpus).toBeGreaterThan(flat.nominalCorpus);
  });
});
