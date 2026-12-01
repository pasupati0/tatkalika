import { describe, it, expect } from 'vitest';
import { calculateEmi, calculateNoCostEmi, computeStandardEmi } from '../emi';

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


describe('No-Cost EMI Engine (Indian Bank Mechanism)', () => {
  it('computes upfront discount equal to total bank interest plus 18% GST on interest and processing fee', () => {
    // ₹60,000 phone on 6-month No-Cost EMI at 15% p.a. bank rate + ₹199 processing fee
    const res = calculateNoCostEmi({
      productPrice: 60_000,
      bankAnnualRate: 15,
      tenureMonths: 6,
      processingFeeType: 'flat',
      processingFeeValue: 199,
    });

    expect(res.baseMonthlyEmi).toBeCloseTo(10_000, 2);
    expect(res.upfrontDiscount).toBeCloseTo(res.totalInterestChargedByBank, 1);
    expect(res.discountedPrincipal + res.upfrontDiscount).toBeCloseTo(60_000, 2);
    expect(res.totalGstOnInterest).toBeCloseTo(res.totalInterestChargedByBank * 0.18, 2);
    expect(res.processingFeeAmount).toBe(199);
    expect(res.processingFeeGst).toBeCloseTo(35.82, 2);
    expect(res.extraCostOverCashPrice).toBeCloseTo(
      res.totalGstOnInterest + res.totalProcessingCharges,
      1
    );
    expect(res.effectiveAnnualCostApr).toBeGreaterThan(0);
    expect(res.monthlySchedule.length).toBe(6);
    expect(res.monthlySchedule[5].closingBalance).toBeCloseTo(0, 2);
  });
});
