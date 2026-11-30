import { describe, it, expect } from 'vitest';
import { calculateEmi, computeStandardEmi } from '../emi';

describe('EMI Engine (RBI KFS Compliant)', () => {
  it('computes accurate reducing-balance monthly EMI', () => {
    // ₹50,00,000 at 8.5% p.a. for 20 years (240 months)
    const emi = computeStandardEmi(5_000_000, 8.5, 240);
    expect(emi).toBeCloseTo(43391.16, 1);
  });

  it('includes processing fee + 18% GST and raises KFS APR above headline rate', () => {
    const res = calculateEmi({
      principal: 1_000_000,
      annualRate: 9.0,
      tenureMonths: 60,
      processingFeeType: 'percent',
      processingFeeValue: 1.0, // ₹10,000 + ₹1,800 GST = ₹11,800
    });
    expect(res.processingFeeAmount).toBe(10_000);
    expect(res.processingFeeGst).toBe(1_800);
    expect(res.totalUpfrontCharges).toBe(11_800);
    expect(res.netDisbursedAmount).toBe(988_200);
    expect(res.kfsNominalApr).toBeGreaterThan(9.0);
    expect(res.kfsNominalApr).toBeLessThan(9.8);
  });

  it('reduces tenure and saves interest with lump-sum prepayment (tenure_reduction)', () => {
    const res = calculateEmi({
      principal: 3_000_000,
      annualRate: 8.75,
      tenureMonths: 180,
      processingFeeType: 'flat',
      processingFeeValue: 5000,
      lumpSumPrepayment: 500_000,
      lumpSumMonth: 12,
      prepaymentStrategy: 'tenure_reduction',
    });
    expect(res.monthsSaved).toBeGreaterThan(30);
    expect(res.interestSaved).toBeGreaterThan(500_000);
    expect(res.actualTenureMonths).toBeLessThan(180);
  });

  it('models floating rate reset at specified month', () => {
    const baseline = calculateEmi({
      principal: 2_000_000,
      annualRate: 8.5,
      tenureMonths: 120,
      processingFeeType: 'flat',
      processingFeeValue: 0,
    });
    const hiked = calculateEmi({
      principal: 2_000_000,
      annualRate: 8.5,
      tenureMonths: 120,
      processingFeeType: 'flat',
      processingFeeValue: 0,
      rateResetMonth: 25,
      newAnnualRate: 10.0,
    });
    expect(hiked.actualTotalInterest).toBeGreaterThan(baseline.actualTotalInterest);
    expect(hiked.monthlySchedule[24].appliedRate).toBe(10.0);
  });
});
