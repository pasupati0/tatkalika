import { describe, it, expect } from 'vitest';
import {
  convertCurrency,
  getCrossRateFromMap,
  getDefaultCrossRate,
  parseFrankfurterCurrencies,
  parseFrankfurterRates,
} from '../currency';

describe('Currency Converter Engine (Frankfurter v2 + Offline Presets)', () => {
  it('converts USD to INR accurately using default offline rate', () => {
    const res = convertCurrency({
      amount: 1_000,
      from: 'USD',
      to: 'INR',
      bankMarkupPercent: 0,
    });
    expect(res.interbankRate).toBe(86.5);
    expect(res.convertedInterbank).toBe(86_500);
    expect(res.convertedAfterMarkup).toBe(86_500);
    expect(res.markupLossInTarget).toBe(0);
  });

  it('computes cross-rate between two non-INR currencies (USD to EUR)', () => {
    const expectedRate = getDefaultCrossRate('USD', 'EUR');
    const res = convertCurrency({
      amount: 500,
      from: 'USD',
      to: 'EUR',
      bankMarkupPercent: 0,
    });
    expect(res.interbankRate).toBeCloseTo(expectedRate, 6);
    expect(res.convertedInterbank).toBeCloseTo(500 * expectedRate, 4);
  });

  it('parses Frankfurter v2 /v2/rates flat array and computes arbitrary cross-rates', () => {
    const sampleV2Rates = [
      { date: '2026-11-30', base: 'EUR', quote: 'INR', rate: 92.5 },
      { date: '2026-11-30', base: 'EUR', quote: 'USD', rate: 1.08 },
      { date: '2026-11-30', base: 'EUR', quote: 'THB', rate: 37.0 },
    ];
    const parsed = parseFrankfurterRates(sampleV2Rates);
    expect(parsed).not.toBeNull();
    expect(parsed!.base).toBe('EUR');
    expect(parsed!.date).toBe('2026-11-30');
    expect(parsed!.rates.EUR).toBe(1);

    // 1 INR -> THB = 37.0 / 92.5 = 0.4
    expect(getCrossRateFromMap('INR', 'THB', parsed!.rates)).toBeCloseTo(0.4, 6);
    // 1 USD -> INR = 92.5 / 1.08
    expect(getCrossRateFromMap('USD', 'INR', parsed!.rates)).toBeCloseTo(92.5 / 1.08, 4);
  });

  it('parses Frankfurter v2 /v2/currencies array and filters non-currency assets', () => {
    const sampleV2Currencies = [
      { iso_code: 'THB', name: 'Thai Baht', symbol: '฿', type: 'currency' },
      { iso_code: 'BRL', name: 'Brazilian Real', symbol: 'R$', type: 'currency' },
      { iso_code: 'XAU', name: 'Gold Ounce', symbol: 'XAU', type: 'metal' },
    ];
    const list = parseFrankfurterCurrencies(sampleV2Currencies);
    const codes = list.map((c) => c.code);
    expect(codes).toContain('THB');
    expect(codes).toContain('BRL');
    expect(codes).toContain('INR'); // merged offline preset
    expect(codes).not.toContain('XAU');
  });

  it('computes bank FX markup cost in INR for expanded Frankfurter currencies', () => {
    const ratesMap = { EUR: 1, INR: 92.0, THB: 36.8 };
    const res = convertCurrency({
      amount: 10_000,
      from: 'INR',
      to: 'THB',
      bankMarkupPercent: 2.0,
      ratesMap,
    });
    // 1 INR = 0.4 THB -> 10,000 INR = 4,000 THB interbank; 2% markup = 80 THB = ₹200
    expect(res.convertedInterbank).toBeCloseTo(4_000, 2);
    expect(res.convertedAfterMarkup).toBeCloseTo(3_920, 2);
    expect(res.markupLossInTarget).toBeCloseTo(80, 2);
    expect(res.markupCostInInr).toBeCloseTo(200, 2);
  });
});
