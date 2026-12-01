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
  it('gives ZERO tax for salaried resident earning ₹12.75L under New Regime (₹75k std ded + rebate)', () => {
    const res = calculateIncomeTaxFY2627(baseInput);
    expect(res.newRegime.standardDeduction).toBe(75_000);
    expect(res.newRegime.taxableIncome).toBe(1_200_000);
    expect(res.newRegime.slabTax).toBe(60_000);
    expect(res.newRegime.rebateAmount).toBe(60_000);
    expect(res.newRegime.totalTaxPayable).toBe(0);
  });

  it('excludes flat-rate capital gains & VDA from resident rebate and applies exact flat rates', () => {
    const res = calculateIncomeTaxFY2627({
      ...baseInput,
      grossSalary: 875_000, // Normal taxable = ₹8L (slab tax ₹20k -> fully rebated)
      specialIncome: {
        stcgEquity20: 100_000, // 20% = ₹20,000
        ltcgEquity12_5: 225_000, // ₹1.25L exempt -> 12.5% on ₹1L = ₹12,500
        ltcgOther12_5: 100_000, // 12.5% = ₹12,500
        vdaCrypto30: 50_000, // 30% = ₹15,000
        winnings30: 0,
      },
    });
    expect(res.specialTaxBreakdown.stcgEquityTax).toBe(20_000);
    expect(res.specialTaxBreakdown.ltcgEquityExemption).toBe(125_000);
    expect(res.specialTaxBreakdown.ltcgEquityTax).toBe(12_500);
    expect(res.specialTaxBreakdown.ltcgOtherTax).toBe(12_500);
    expect(res.specialTaxBreakdown.vdaCryptoTax).toBe(15_000);
    expect(res.specialTaxBreakdown.totalSpecialRateTax).toBe(60_000);
    // Normal slab tax ₹20k is rebated, but ₹60k flat-rate tax + 4% cess = ₹62,400 remains payable
    expect(res.newRegime.rebateAmount).toBe(20_000);
    expect(res.newRegime.totalTaxPayable).toBeCloseTo(62_400, 2);
  });

  it('disables rebate for NRI and applies DTAA flat treaty rate when lower than domestic slab', () => {
    const res = calculateIncomeTaxFY2627({
      ...baseInput,
      grossSalary: 2_500_000, // Already in 30% slab
      nroInterestIncome: 500_000,
      nreInterestIncome: 400_000,
      residentialStatus: 'nri',
      dtaa: {
        enabled: true,
        countryCode: 'UAE',
        treatyInterestRate: 12.5,
      },
    });
    expect(res.nriSummary.section156RebateAllowed).toBe(false);
    expect(res.nriSummary.dtaaEnabled).toBe(true);
    // 12.5% flat DTAA on ₹5L = ₹62,500 (no cess) vs 30%+4% = 31.2% = ₹1,56,000 domestic
    expect(res.nriSummary.nroTdsWithDtaa).toBe(62_500);
    expect(res.nriSummary.nroTdsSavedByDtaa).toBeCloseTo(156_000 - 62_500, 2);
    expect(res.newRegime.dtaaFlatNroTax).toBe(62_500);
    expect(res.newRegime.dtaaTaxSaved).toBeGreaterThan(80_000);
  });

  it('caps surcharge on equity STCG/LTCG at 15% even when total income exceeds ₹5 Cr', () => {
    const res = calculateIncomeTaxFY2627({
      ...baseInput,
      grossSalary: 0,
      specialIncome: {
        stcgEquity20: 60_000_000, // ₹6 Cr -> 20% = ₹1.2 Cr; surcharge capped at 15% = ₹18L
        ltcgEquity12_5: 0,
        ltcgOther12_5: 0,
        vdaCrypto30: 0,
        winnings30: 0,
      },
    });
    expect(res.newRegime.surchargeBeforeRelief).toBeCloseTo(1_800_000, 2);
    expect(res.oldRegime.surchargeBeforeRelief).toBeCloseTo(1_800_000, 2);
  });
});
