export type FxCurrencyCode = string;

export interface FxCurrencyMeta {
  code: FxCurrencyCode;
  name: string;
  symbol: string;
  defaultInrPerUnit?: number; // Offline fallback preset (1 unit = X INR)
}

export const FRANKFURTER_API_BASE = 'https://api.frankfurter.dev';
export const FX_CACHE_STORAGE_KEY = 'ganaka_v1_fx_cache';
export const FX_CACHE_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours

export const POPULAR_CURRENCY_CODES: string[] = [
  'INR',
  'USD',
  'EUR',
  'GBP',
  'AED',
  'SGD',
  'CAD',
  'AUD',
  'JPY',
  'CHF',
];

// Built-in offline fallback presets (used on first paint and when offline)
export const FX_CURRENCIES: FxCurrencyMeta[] = [
  { code: 'INR', name: 'Indian Rupee', symbol: '₹', defaultInrPerUnit: 1 },
  { code: 'USD', name: 'US Dollar', symbol: '$', defaultInrPerUnit: 86.5 },
  { code: 'EUR', name: 'Euro', symbol: '€', defaultInrPerUnit: 93.8 },
  { code: 'GBP', name: 'British Pound', symbol: '£', defaultInrPerUnit: 110.2 },
  { code: 'AED', name: 'UAE Dirham', symbol: 'د.إ', defaultInrPerUnit: 23.55 },
  { code: 'SGD', name: 'Singapore Dollar', symbol: 'S$', defaultInrPerUnit: 64.4 },
  { code: 'CAD', name: 'Canadian Dollar', symbol: 'C$', defaultInrPerUnit: 61.2 },
  { code: 'AUD', name: 'Australian Dollar', symbol: 'A$', defaultInrPerUnit: 55.8 },
  { code: 'JPY', name: 'Japanese Yen', symbol: '¥', defaultInrPerUnit: 0.57 },
  { code: 'CHF', name: 'Swiss Franc', symbol: 'CHF ', defaultInrPerUnit: 97.5 },
];

export interface FrankfurterRateSnapshot {
  base: string; // 'EUR'
  date: string; // ISO date from Frankfurter (e.g., '2026-12-01')
  fetchedAt: number; // Epoch ms
  rates: Record<string, number>; // Map of CURRENCY_CODE -> units per 1 base
  currencies: FxCurrencyMeta[];
}

export function resolveCurrencySymbol(code: string, providedSymbol?: string): string {
  if (providedSymbol && providedSymbol.trim().length > 0) {
    return providedSymbol.trim().length > 2 ? `${providedSymbol.trim()} ` : providedSymbol.trim();
  }
  const preset = FX_CURRENCIES.find((c) => c.code === code);
  if (preset) return preset.symbol;

  try {
    const parts = new Intl.NumberFormat('en', {
      style: 'currency',
      currency: code,
      currencyDisplay: 'narrowSymbol',
    }).formatToParts(1);
    const sym = parts.find((p) => p.type === 'currency')?.value;
    if (sym) {
      return sym.length > 2 ? `${sym} ` : sym;
    }
  } catch {
    // Fallback to ISO code if Intl doesn't recognize a niche/historical code
  }
  return `${code} `;
}

export function buildOfflineRatesMap(): Record<string, number> {
  const eurPreset = FX_CURRENCIES.find((c) => c.code === 'EUR')?.defaultInrPerUnit ?? 93.8;
  const map: Record<string, number> = { EUR: 1 };
  for (const c of FX_CURRENCIES) {
    if (c.defaultInrPerUnit && c.defaultInrPerUnit > 0) {
      map[c.code] = eurPreset / c.defaultInrPerUnit;
    }
  }
  return map;
}

/**
 * Parses Frankfurter /v2/currencies (array of objects) or /v1/currencies (code->name map)
 * and merges with built-in FX_CURRENCIES presets.
 */
export function parseFrankfurterCurrencies(payload: unknown): FxCurrencyMeta[] {
  const byCode = new Map<string, FxCurrencyMeta>();

  for (const preset of FX_CURRENCIES) {
    byCode.set(preset.code, { ...preset });
  }

  if (Array.isArray(payload)) {
    for (const item of payload) {
      if (!item || typeof item !== 'object') continue;
      const rec = item as Record<string, unknown>;
      const rawCode = rec.iso_code ?? rec.code;
      if (typeof rawCode !== 'string' || !rawCode.trim()) continue;

      // Filter out non-currency assets if type is explicitly provided and not 'currency'
      if (typeof rec.type === 'string' && rec.type.toLowerCase() !== 'currency') {
        continue;
      }

      const code = rawCode.trim().toUpperCase();
      const name = typeof rec.name === 'string' && rec.name.trim() ? rec.name.trim() : code;
      const rawSymbol = typeof rec.symbol === 'string' ? rec.symbol : undefined;
      const existing = byCode.get(code);

      byCode.set(code, {
        code,
        name,
        symbol: resolveCurrencySymbol(code, rawSymbol ?? existing?.symbol),
        defaultInrPerUnit: existing?.defaultInrPerUnit,
      });
    }
  } else if (payload && typeof payload === 'object') {
    for (const [rawCode, rawName] of Object.entries(payload as Record<string, unknown>)) {
      if (typeof rawName !== 'string') continue;
      const code = rawCode.trim().toUpperCase();
      const existing = byCode.get(code);
      byCode.set(code, {
        code,
        name: rawName.trim() || code,
        symbol: resolveCurrencySymbol(code, existing?.symbol),
        defaultInrPerUnit: existing?.defaultInrPerUnit,
      });
    }
  }

  return Array.from(byCode.values()).sort((a, b) => a.code.localeCompare(b.code));
}

/**
 * Parses Frankfurter /v2/rates?base=EUR (flat array of { date, base, quote, rate })
 * or /v1/latest ({ base, date, rates: { ... } }).
 */
export function parseFrankfurterRates(
  payload: unknown
): { base: string; date: string; rates: Record<string, number> } | null {
  if (Array.isArray(payload) && payload.length > 0) {
    const rates: Record<string, number> = {};
    let base = 'EUR';
    let latestDate = '';

    for (const row of payload) {
      if (!row || typeof row !== 'object') continue;
      const rec = row as Record<string, unknown>;
      const rowBase = typeof rec.base === 'string' ? rec.base.toUpperCase() : base;
      const quote = typeof rec.quote === 'string' ? rec.quote.toUpperCase() : '';
      const rate = typeof rec.rate === 'number' ? rec.rate : Number(rec.rate);
      const date = typeof rec.date === 'string' ? rec.date : '';

      if (!quote || !Number.isFinite(rate) || rate <= 0) continue;
      base = rowBase;
      rates[quote] = rate;
      if (date > latestDate) latestDate = date;
    }

    if (Object.keys(rates).length === 0) return null;
    rates[base] = 1;
    return { base, date: latestDate || new Date().toISOString().slice(0, 10), rates };
  }

  if (payload && typeof payload === 'object' && 'rates' in payload) {
    const rec = payload as { base?: string; date?: string; rates?: Record<string, number> };
    if (!rec.rates || typeof rec.rates !== 'object') return null;
    const base = (rec.base ?? 'EUR').toUpperCase();
    const rates: Record<string, number> = { [base]: 1 };
    for (const [k, v] of Object.entries(rec.rates)) {
      if (typeof v === 'number' && Number.isFinite(v) && v > 0) {
        rates[k.toUpperCase()] = v;
      }
    }
    return {
      base,
      date: rec.date ?? new Date().toISOString().slice(0, 10),
      rates,
    };
  }

  return null;
}

export function getDefaultCrossRate(from: FxCurrencyCode, to: FxCurrencyCode): number {
  const f = from.toUpperCase();
  const t = to.toUpperCase();
  if (f === t) return 1;
  const fromMeta = FX_CURRENCIES.find((c) => c.code === f);
  const toMeta = FX_CURRENCIES.find((c) => c.code === t);
  if (fromMeta?.defaultInrPerUnit && toMeta?.defaultInrPerUnit) {
    return fromMeta.defaultInrPerUnit / toMeta.defaultInrPerUnit;
  }
  return 1;
}

export function getCrossRateFromMap(
  from: FxCurrencyCode,
  to: FxCurrencyCode,
  ratesMap?: Record<string, number>
): number {
  const f = from.toUpperCase();
  const t = to.toUpperCase();
  if (f === t) return 1;
  if (ratesMap) {
    const rf = ratesMap[f];
    const rt = ratesMap[t];
    if (rf && rt && rf > 0 && rt > 0) {
      return rt / rf;
    }
  }
  return getDefaultCrossRate(f, t);
}

export async function fetchFrankfurterSnapshot(
  fetchImpl: typeof fetch = fetch,
  timeoutMs = 8000
): Promise<FrankfurterRateSnapshot> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const [ratesRes, currenciesRes] = await Promise.all([
      fetchImpl(`${FRANKFURTER_API_BASE}/v2/rates?base=EUR`, {
        signal: controller.signal,
        headers: { Accept: 'application/json' },
      }),
      fetchImpl(`${FRANKFURTER_API_BASE}/v2/currencies`, {
        signal: controller.signal,
        headers: { Accept: 'application/json' },
      }),
    ]);

    if (!ratesRes.ok) {
      throw new Error(`Frankfurter rates HTTP ${ratesRes.status}`);
    }

    const ratesJson = await ratesRes.json();
    const parsedRates = parseFrankfurterRates(ratesJson);
    if (!parsedRates) {
      throw new Error('Unexpected Frankfurter rates response format.');
    }

    let currencies = FX_CURRENCIES;
    if (currenciesRes.ok) {
      const currenciesJson = await currenciesRes.json();
      const parsedCurrencies = parseFrankfurterCurrencies(currenciesJson);
      // Keep only currencies that actually have a quote in the latest rates map (plus EUR base)
      const availableCodes = new Set(Object.keys(parsedRates.rates));
      const filtered = parsedCurrencies.filter((c) => availableCodes.has(c.code));
      if (filtered.length > 0) {
        currencies = filtered;
      }
    }

    return {
      base: parsedRates.base,
      date: parsedRates.date,
      fetchedAt: Date.now(),
      rates: parsedRates.rates,
      currencies,
    };
  } finally {
    clearTimeout(timer);
  }
}

export interface CurrencyConversionInput {
  amount: number;
  from: FxCurrencyCode;
  to: FxCurrencyCode;
  customRate?: number; // 1 unit of `from` = `customRate` units of `to`
  bankMarkupPercent: number; // Optional bank/card FX markup (%)
  ratesMap?: Record<string, number>; // Optional live/cached reference rate table
}

export interface CurrencyConversionResult {
  amount: number;
  from: FxCurrencyCode;
  to: FxCurrencyCode;
  interbankRate: number;
  inverseRate: number;
  effectiveBankRate: number;
  convertedInterbank: number;
  convertedAfterMarkup: number;
  markupLossInTarget: number;
  markupCostInInr: number;
}

export function convertCurrency(input: CurrencyConversionInput): CurrencyConversionResult {
  const amount = Math.max(0, input.amount);
  const markupPct = Math.max(0, input.bankMarkupPercent);

  const interbankRate =
    input.customRate !== undefined && input.customRate > 0
      ? input.customRate
      : getCrossRateFromMap(input.from, input.to, input.ratesMap);

  const inverseRate = interbankRate > 0 ? 1 / interbankRate : 0;

  // When converting `from` -> `to`, a bank markup reduces the target currency received
  const effectiveBankRate = interbankRate * Math.max(0, 1 - markupPct / 100);
  const convertedInterbank = amount * interbankRate;
  const convertedAfterMarkup = amount * effectiveBankRate;
  const markupLossInTarget = Math.max(0, convertedInterbank - convertedAfterMarkup);

  const targetToInrRate = getCrossRateFromMap(input.to, 'INR', input.ratesMap);
  const markupCostInInr = markupLossInTarget * targetToInrRate;

  return {
    amount,
    from: input.from,
    to: input.to,
    interbankRate,
    inverseRate,
    effectiveBankRate,
    convertedInterbank,
    convertedAfterMarkup,
    markupLossInTarget,
    markupCostInInr,
  };
}
