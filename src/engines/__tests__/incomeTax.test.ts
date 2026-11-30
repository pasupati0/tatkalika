import { describe, it, expect } from 'vitest';
import { calculateIncomeTaxFY2627 } from '../incomeTax';

const baseInput = {
  grossSalary: 1_275_000,
  otherIncome: 0,
  nroInterestIncome: 0,
  nreInterestIncome: 0,
  isSalaried: true,
  ageGroup: 'below_60' as const,
  residentialStatus: 'resident' as const,
  deduction80C: 150_000,
  deduction80D: 25_000,
  deduction80CCD1B: 50_000,
  homeLoanInterest24b: 0,
  otherOldDeductions: 0,
  hra: {
    basicPlusDa: 600_000,
    hraReceived: 240_000,
    annualRentPaid: 180_000,
    isMetroCity: true,
  },
};

describe('Income Tax Engine (FY 2026-27 / Income-tax Act, 2025)', () => {
  it('gives ZERO tax for salaried resident earning ₹12.75L under New Regime (₹75k std ded + Sec 157 rebate)', () => {
    const res = calculateIncomeTaxFY2627(baseInput);
    expect(res.newRegime.standardDeduction).toBe(75_000);
    expect(res.newRegime.taxableIncome).toBe(1_200_000);
    expect(res.newRegime.slabTax).toBe(60_000);
    expect(res.newRegime.rebateAmount).toBe(60_000);
    expect(res.newRegime.totalTaxPayable).toBe(0);
  });

  it('applies marginal relief for resident slightly above ₹12L taxable income', () => {
    const res = calculateIncomeTaxFY2627({
      ...baseInput,
      grossSalary: 1_285_000, // Taxable = ₹12,10,000; Slab tax = ₹61,500; Excess over 12L = ₹10,000
    });
    expect(res.newRegime.taxableIncome).toBe(1_210_000);
    expect(res.newRegime.taxAfterRebate).toBe(10_000);
    expect(res.newRegime.totalTaxPayable).toBeCloseTo(10_400, 2); // +4% cess
  });

  it('disables Section 157 rebate for Non-Resident (NRI) and computes NRO TDS vs exempt NRE', () => {
    const res = calculateIncomeTaxFY2627({
      ...baseInput,
      grossSalary: 1_000_000,
      nroInterestIncome: 200_000,
      nreInterestIncome: 500_000,
      residentialStatus: 'nri',
    });
    expect(res.nriSummary.section157RebateAllowed).toBe(false);
    expect(res.newRegime.rebateAmount).toBe(0);
    expect(res.newRegime.totalTaxPayable).toBeGreaterThan(0);
    expect(res.nriSummary.nreInterestExempt).toBe(500_000);
    expect(res.nriSummary.nroTdsBase30Percent).toBe(60_000);
    expect(res.nriSummary.dtaaReliefEligible).toBe(true);
  });

  it('caps New Regime surcharge at 25% vs Old Regime 37% above ₹5 Cr', () => {
    const res = calculateIncomeTaxFY2627({
      ...baseInput,
      grossSalary: 60_000_000,
    });
    expect(res.newRegime.surchargeRate).toBe(25);
    expect(res.oldRegime.surchargeRate).toBe(37);
  });
});
