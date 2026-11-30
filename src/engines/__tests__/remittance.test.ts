import { describe, it, expect } from 'vitest';
import {
  calculateRule32ForexGst,
  calculateLrsTcsFY2627,
  calculateRemittance,
} from '../remittance';

describe('INR Currency & Remittance Engine (RBI LRS + Rule 32(2)(b) + FY 2026-27 TCS)', () => {
  it('computes Rule 32(2)(b) CGST slabbed forex GST including min ₹45 and max ₹10,800 cap', () => {
    expect(calculateRule32ForexGst(10_000)).toBe(45); // Minimum ₹45
    expect(calculateRule32ForexGst(100_000)).toBeCloseTo(180, 2);
    expect(calculateRule32ForexGst(500_000)).toBeCloseTo(180 + 400_000 * 0.0009, 2); // ₹540
    expect(calculateRule32ForexGst(1_000_000)).toBeCloseTo(990, 2);
    expect(calculateRule32ForexGst(100_000_000)).toBe(10_800); // Hard cap ₹10,800
  });

  it('computes Finance Act 2026 Section 394(1) TCS rates accurately', () => {
    // Education via Sec 80E Loan -> 0%
    expect(calculateLrsTcsFY2627(2_500_000, 0, 'education_loan').tcsAmount).toBe(0);

    // Self-funded education / medical -> 0% up to ₹10L, 2% above
    const eduSelf = calculateLrsTcsFY2627(1_500_000, 0, 'education_self_or_medical');
    expect(eduSelf.taxableAmount).toBe(500_000);
    expect(eduSelf.tcsAmount).toBe(10_000);

    // Overseas tour package -> 2% from ₹1
    const tour = calculateLrsTcsFY2627(400_000, 0, 'overseas_tour');
    expect(tour.tcsAmount).toBe(8_000);

    // Investments / Gifts / Property -> 0% up to ₹10L, 20% above (respecting prior FY usage)
    const invest = calculateLrsTcsFY2627(800_000, 600_000, 'other_lrs');
    // Cumulative = 14L -> ₹4L exceeds ₹10L threshold -> 20% of ₹4L = ₹80,000
    expect(invest.taxableAmount).toBe(400_000);
    expect(invest.tcsAmount).toBe(80_000);
  });

  it('flags RBI $250,000 LRS cap breach', () => {
    const res = calculateRemittance({
      amount: 100_000,
      direction: 'fx_to_inr',
      currency: 'USD',
      interbankRateInr: 86.5,
      usdInrRate: 86.5,
      bankMarkupPercent: 1.0,
      wireFeeInr: 1_000,
      purpose: 'other_lrs',
      priorFyRemittanceInr: 0,
      priorFyLrsUsedUsd: 200_000,
    });
    expect(res.exceedsLrsCap).toBe(true);
    expect(res.totalFyLrsUsedUsd).toBeCloseTo(300_000, 0);
  });
});
