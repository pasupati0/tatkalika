import React, { useEffect, useMemo, useState } from 'react';
import {
  buildOfflineRatesMap,
  convertCurrency,
  fetchFrankfurterSnapshot,
  FX_CACHE_STORAGE_KEY,
  FX_CACHE_TTL_MS,
  FX_CURRENCIES,
  getCrossRateFromMap,
  POPULAR_CURRENCY_CODES,
  type FrankfurterRateSnapshot,
  type FxCurrencyCode,
  type FxCurrencyMeta,
} from '@/engines/currency';
import { useLocalStore } from '@/hooks/useLocalStore';
import { formatINR, formatNumberIN } from '@/utils/formatters';

interface StoredCurrencyForm {
  amountA: number;
  currencyA: FxCurrencyCode;
  currencyB: FxCurrencyCode;
  activeSide: 'A' | 'B';
  amountBInput: number;
  manualRate: number | null; // 1 currencyA = X currencyB (null = reference rate)
  bankMarkupPercent: number;
}

const DEFAULT_CURRENCY_STATE: StoredCurrencyForm = {
  amountA: 1_000,
  currencyA: 'USD',
  currencyB: 'INR',
  activeSide: 'A',
  amountBInput: 86_500,
  manualRate: null,
  bankMarkupPercent: 0,
};

const POPULAR_FROM_INR_CODES: FxCurrencyCode[] = ['USD', 'EUR', 'GBP', 'AED', 'SGD', 'CAD', 'AUD', 'JPY'];

export const CurrencyConverter: React.FC = () => {
  const [form, setForm, resetForm] = useLocalStore<StoredCurrencyForm>(
    'currency_converter_state_v2',
    DEFAULT_CURRENCY_STATE
  );

  const [snapshot, setSnapshot] = useState<FrankfurterRateSnapshot | null>(null);
  const [rateStatus, setRateStatus] = useState<'offline' | 'loading' | 'live' | 'error'>('offline');
  const [currencySearch, setCurrencySearch] = useState('');

  useEffect(() => {
    let cancelled = false;

    const loadCachedAndRefresh = async () => {
      let cached: FrankfurterRateSnapshot | null = null;
      try {
        const raw = window.localStorage.getItem(FX_CACHE_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as FrankfurterRateSnapshot;
          if (parsed && parsed.rates && Array.isArray(parsed.currencies)) {
            cached = parsed;
            if (!cancelled) {
              setSnapshot(parsed);
              setRateStatus('live');
            }
          }
        }
      } catch {
        // Ignore corrupted cache
      }

      const isFresh = cached && Date.now() - cached.fetchedAt < FX_CACHE_TTL_MS;
      if (isFresh) return;

      if (!cancelled) setRateStatus('loading');
      try {
        const fresh = await fetchFrankfurterSnapshot();
        if (cancelled) return;
        setSnapshot(fresh);
        setRateStatus('live');
        try {
          window.localStorage.setItem(FX_CACHE_STORAGE_KEY, JSON.stringify(fresh));
        } catch {
          // Ignore quota errors
        }
      } catch {
        if (!cancelled) {
          setRateStatus(cached ? 'live' : 'error');
        }
      }
    };

    loadCachedAndRefresh();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleRefreshRates = async () => {
    setRateStatus('loading');
    try {
      const fresh = await fetchFrankfurterSnapshot();
      setSnapshot(fresh);
      setRateStatus('live');
      try {
        window.localStorage.setItem(FX_CACHE_STORAGE_KEY, JSON.stringify(fresh));
      } catch {
        // Ignore quota errors
      }
    } catch {
      setRateStatus(snapshot ? 'live' : 'error');
    }
  };

  const activeCurrencies: FxCurrencyMeta[] = useMemo(
    () => (snapshot?.currencies && snapshot.currencies.length > 0 ? snapshot.currencies : FX_CURRENCIES),
    [snapshot]
  );

  const activeRatesMap = useMemo(
    () => (snapshot?.rates ? snapshot.rates : buildOfflineRatesMap()),
    [snapshot]
  );

  const { popularOptions, otherOptions } = useMemo(() => {
    const query = currencySearch.trim().toLowerCase();
    const matches = (c: FxCurrencyMeta) =>
      !query ||
      c.code.toLowerCase().includes(query) ||
      c.name.toLowerCase().includes(query) ||
      c.code === form.currencyA ||
      c.code === form.currencyB;

    const popularSet = new Set(POPULAR_CURRENCY_CODES);
    const popular: FxCurrencyMeta[] = [];
    const others: FxCurrencyMeta[] = [];

    for (const code of POPULAR_CURRENCY_CODES) {
      const found = activeCurrencies.find((c) => c.code === code);
      if (found && matches(found)) popular.push(found);
    }
    for (const c of activeCurrencies) {
      if (!popularSet.has(c.code) && matches(c)) {
        others.push(c);
      }
    }
    return { popularOptions: popular, otherOptions: others };
  }, [activeCurrencies, currencySearch, form.currencyA, form.currencyB]);

  const referenceRate = useMemo(
    () => getCrossRateFromMap(form.currencyA, form.currencyB, activeRatesMap),
    [form.currencyA, form.currencyB, activeRatesMap]
  );

  const appliedBaseRate =
    form.manualRate !== null && form.manualRate > 0 ? form.manualRate : referenceRate;
  const effectiveRateAToB = appliedBaseRate * Math.max(0.000001, 1 - Math.max(0, form.bankMarkupPercent) / 100);

  // Bidirectional calculation: editing Side A updates Side B, editing Side B updates Side A
  const valueA = useMemo(() => {
    if (form.activeSide === 'A') return form.amountA;
    return effectiveRateAToB > 0 ? Number((form.amountBInput / effectiveRateAToB).toFixed(4)) : 0;
  }, [form.activeSide, form.amountA, form.amountBInput, effectiveRateAToB]);

  const valueB = useMemo(() => {
    if (form.activeSide === 'B') return form.amountBInput;
    return Number((form.amountA * effectiveRateAToB).toFixed(2));
  }, [form.activeSide, form.amountA, form.amountBInput, effectiveRateAToB]);

  const conversionSummary = useMemo(
    () =>
      convertCurrency({
        amount: valueA,
        from: form.currencyA,
        to: form.currencyB,
        customRate: appliedBaseRate,
        bankMarkupPercent: form.bankMarkupPercent,
        ratesMap: activeRatesMap,
      }),
    [valueA, form.currencyA, form.currencyB, appliedBaseRate, form.bankMarkupPercent, activeRatesMap]
  );

  const metaA =
    activeCurrencies.find((c) => c.code === form.currencyA) ?? {
      code: form.currencyA,
      name: form.currencyA,
      symbol: `${form.currencyA} `,
    };
  const metaB =
    activeCurrencies.find((c) => c.code === form.currencyB) ?? {
      code: form.currencyB,
      name: form.currencyB,
      symbol: `${form.currencyB} `,
    };

  const handleAmountAChange = (rawVal: number) => {
    const clean = Math.max(0, rawVal);
    setForm((prev) => ({
      ...prev,
      activeSide: 'A',
      amountA: clean,
      amountBInput: Number((clean * effectiveRateAToB).toFixed(2)),
    }));
  };

  const handleAmountBChange = (rawVal: number) => {
    const clean = Math.max(0, rawVal);
    setForm((prev) => ({
      ...prev,
      activeSide: 'B',
      amountBInput: clean,
      amountA: effectiveRateAToB > 0 ? Number((clean / effectiveRateAToB).toFixed(4)) : 0,
    }));
  };

  const handleSwap = () => {
    setForm((prev) => ({
      ...prev,
      currencyA: prev.currencyB,
      currencyB: prev.currencyA,
      amountA: valueB,
      amountBInput: valueA,
      activeSide: 'A',
      manualRate: null,
    }));
  };

  // Fixed "₹1,000 in Popular Currencies" grid
  const popularInrConversions = useMemo(() => {
    return POPULAR_FROM_INR_CODES.filter((code) => Boolean(activeRatesMap[code])).map((code) => {
      const meta =
        activeCurrencies.find((c) => c.code === code) ?? {
          code,
          name: code,
          symbol: `${code} `,
        };
      const conv = convertCurrency({
        amount: 1_000,
        from: 'INR',
        to: code,
        bankMarkupPercent: 0,
        ratesMap: activeRatesMap,
      });
      return {
        meta,
        value: conv.convertedInterbank,
        rate: conv.interbankRate,
      };
    });
  }, [activeRatesMap, activeCurrencies]);

  const displayedRateInput =
    form.manualRate !== null ? form.manualRate : Number(referenceRate.toFixed(6));

  return (
    <section className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Bidirectional Converter Card */}
        <div className="lg:col-span-7 min-w-0 bg-white dark:bg-surface-cardDark rounded-2xl border border-orange-200/80 dark:border-slate-700 p-5 sm:p-6 shadow-sm space-y-5">
          {/* Action Bar (Highlighted title & subtitle stripped) */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={handleRefreshRates}
              disabled={rateStatus === 'loading'}
              className="px-3.5 py-1.5 rounded-lg text-sm font-semibold bg-brand-50 dark:bg-slate-800 text-brand-700 dark:text-orange-300 border border-orange-200 dark:border-slate-700 hover:bg-orange-100 dark:hover:bg-slate-700 disabled:opacity-60 transition-colors"
            >
              {rateStatus === 'loading' ? 'Refreshing...' : '↻ Refresh Rates'}
            </button>
            <button
              type="button"
              onClick={() => {
                setCurrencySearch('');
                resetForm();
              }}
              className="text-sm font-semibold text-brand-700 dark:text-orange-400 hover:underline"
            >
              Reset
            </button>
          </div>

          {/* Search Filter for 160+ Currencies */}
          <div>
            <label htmlFor="cc-search" className="sr-only">Filter Currencies</label>
            <input
              id="cc-search"
              type="search"
              placeholder="Search currency by code or name (e.g., INR, USD, THB, AED)..."
              value={currencySearch}
              onChange={(e) => setCurrencySearch(e.target.value)}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-brand-50/40 dark:bg-slate-900 px-3.5 py-2 text-slate-900 dark:text-white focus:border-brand-600 outline-none"
            />
          </div>

          {/* Side A: Currency + Editable Amount */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 rounded-xl bg-brand-50/50 dark:bg-slate-900/70 border border-orange-200/70 dark:border-slate-700">
            <div className="min-w-0">
              <label htmlFor="cc-from" className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                Currency 1
              </label>
              <select
                id="cc-from"
                value={form.currencyA}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, currencyA: e.target.value, manualRate: null, activeSide: 'A' }))
                }
                className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-3 py-2.5 text-slate-900 dark:text-white"
              >
                {popularOptions.length > 0 && (
                  <optgroup label="Popular Currencies">
                    {popularOptions.map((c) => (
                      <option key={`a-pop-${c.code}`} value={c.code}>
                        {c.code} – {c.name}
                      </option>
                    ))}
                  </optgroup>
                )}
                {otherOptions.length > 0 && (
                  <optgroup label="All Currencies">
                    {otherOptions.map((c) => (
                      <option key={`a-all-${c.code}`} value={c.code}>
                        {c.code} – {c.name}
                      </option>
                    ))}
                  </optgroup>
                )}
              </select>
            </div>
            <div>
              <label htmlFor="cc-amount-a" className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                Amount ({form.currencyA})
              </label>
              <input
                id="cc-amount-a"
                type="number"
                min={0}
                step="any"
                value={valueA}
                onChange={(e) => handleAmountAChange(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-3.5 py-2.5 tabular-nums font-bold text-slate-900 dark:text-white focus:border-brand-600 outline-none"
              />
            </div>
          </div>

          {/* Swap Button */}
          <div className="flex justify-center -my-2">
            <button
              type="button"
              onClick={handleSwap}
              aria-label="Swap Currencies"
              className="px-5 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold shadow-sm transition-colors"
            >
              ⇅ Swap
            </button>
          </div>

          {/* Side B: Currency + Editable Amount (updates Side A vice versa) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 rounded-xl bg-brand-50/50 dark:bg-slate-900/70 border border-orange-200/70 dark:border-slate-700">
            <div className="min-w-0">
              <label htmlFor="cc-to" className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                Currency 2
              </label>
              <select
                id="cc-to"
                value={form.currencyB}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, currencyB: e.target.value, manualRate: null, activeSide: 'A' }))
                }
                className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-3 py-2.5 text-slate-900 dark:text-white"
              >
                {popularOptions.length > 0 && (
                  <optgroup label="Popular Currencies">
                    {popularOptions.map((c) => (
                      <option key={`b-pop-${c.code}`} value={c.code}>
                        {c.code} – {c.name}
                      </option>
                    ))}
                  </optgroup>
                )}
                {otherOptions.length > 0 && (
                  <optgroup label="All Currencies">
                    {otherOptions.map((c) => (
                      <option key={`b-all-${c.code}`} value={c.code}>
                        {c.code} – {c.name}
                      </option>
                    ))}
                  </optgroup>
                )}
              </select>
            </div>
            <div>
              <label htmlFor="cc-amount-b" className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                Amount ({form.currencyB})
              </label>
              <input
                id="cc-amount-b"
                type="number"
                min={0}
                step="any"
                value={valueB}
                onChange={(e) => handleAmountBChange(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-3.5 py-2.5 tabular-nums font-bold text-slate-900 dark:text-white focus:border-brand-600 outline-none"
              />
            </div>
          </div>

          {/* Editable Exchange Rate + Bank FX Markup */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-orange-100 dark:border-slate-700">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                <label htmlFor="cc-rate" className="font-semibold text-slate-700 dark:text-slate-200">
                  Rate (1 {form.currencyA} = {form.currencyB})
                </label>
                {form.manualRate !== null && (
                  <button
                    type="button"
                    onClick={() => setForm((prev) => ({ ...prev, manualRate: null }))}
                    className="text-sm font-semibold text-brand-700 dark:text-orange-400 hover:underline"
                  >
                    Use Reference
                  </button>
                )}
              </div>
              <input
                id="cc-rate"
                type="number"
                min={0.000001}
                step="any"
                value={displayedRateInput}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    manualRate: Math.max(0.000001, Number(e.target.value)),
                  }))
                }
                className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-brand-50/40 dark:bg-slate-900 px-3 py-2.5 tabular-nums font-semibold"
              />
            </div>

            <div>
              <label htmlFor="cc-markup" className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                Bank / Card FX Markup (%)
              </label>
              <input
                id="cc-markup"
                type="number"
                min={0}
                max={15}
                step={0.25}
                value={form.bankMarkupPercent}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    bankMarkupPercent: Math.max(0, Number(e.target.value)),
                  }))
                }
                className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-brand-50/40 dark:bg-slate-900 px-3 py-2.5 tabular-nums font-semibold"
              />
            </div>
          </div>
        </div>

        {/* Right: Summary Card */}
        <div className="lg:col-span-5 min-w-0 space-y-5">
          <div className="bg-gradient-to-br from-brand-600 to-brand-700 text-white rounded-2xl p-6 shadow-md">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-medium text-orange-100 tabular-nums">
                {metaA.symbol}
                {formatNumberIN(valueA, 2)} {form.currencyA} =
              </p>
              <span className="px-2.5 py-0.5 rounded-full text-sm font-bold bg-white/20">
                {form.manualRate !== null
                  ? 'Manual Rate'
                  : snapshot
                    ? 'Reference Rate'
                    : 'Offline Preset'}
              </span>
            </div>

            <p className="text-3xl sm:text-4xl font-extrabold tabular-nums mt-1 break-words">
              {metaB.symbol}
              {formatNumberIN(valueB, 2)} {form.currencyB}
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-5 pt-4 border-t border-white/20 tabular-nums">
              <div>
                <p className="text-sm text-orange-100">Reference Rate</p>
                <p className="text-base font-bold">
                  1 {form.currencyA} = {conversionSummary.interbankRate.toFixed(4)} {form.currencyB}
                </p>
              </div>
              <div>
                <p className="text-sm text-orange-100">Inverse Rate</p>
                <p className="text-base font-bold">
                  1 {form.currencyB} = {conversionSummary.inverseRate.toFixed(4)} {form.currencyA}
                </p>
              </div>
            </div>
          </div>

          {form.bankMarkupPercent > 0 && (
            <div className="bg-white dark:bg-surface-cardDark rounded-2xl border border-orange-200/80 dark:border-slate-700 p-5 shadow-sm space-y-2.5 tabular-nums">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Bank / Card FX Spread Impact ({form.bankMarkupPercent}%)
              </h3>
              <div className="flex flex-wrap justify-between gap-2 text-sm">
                <span>Reference Value:</span>
                <span className="font-semibold">
                  {metaB.symbol}
                  {formatNumberIN(conversionSummary.convertedInterbank, 2)} {form.currencyB}
                </span>
              </div>
              <div className="flex flex-wrap justify-between gap-2 text-sm">
                <span>After {form.bankMarkupPercent}% Markup:</span>
                <span className="font-semibold">
                  {metaB.symbol}
                  {formatNumberIN(conversionSummary.convertedAfterMarkup, 2)} {form.currencyB}
                </span>
              </div>
              <div className="flex flex-wrap justify-between gap-2 text-sm pt-2 border-t border-orange-100 dark:border-slate-700 font-bold text-brand-700 dark:text-orange-400">
                <span>Hidden Markup Cost:</span>
                <span>
                  {metaB.symbol}
                  {formatNumberIN(conversionSummary.markupLossInTarget, 2)} ({formatINR(conversionSummary.markupCostInInr)})
                </span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Fixed "₹1,000 in Popular Currencies" Grid */}
      <div className="bg-white dark:bg-surface-cardDark rounded-2xl border border-orange-200/80 dark:border-slate-700 p-5 sm:p-6 shadow-sm">
        <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-4">
          ₹1,000 in Popular Currencies
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 tabular-nums">
          {popularInrConversions.map((item) => (
            <div
              key={item.meta.code}
              className="rounded-xl border border-orange-200/70 dark:border-slate-700 bg-brand-50/40 dark:bg-slate-900/70 p-3.5"
            >
              <p className="text-sm font-semibold text-slate-600 dark:text-slate-400">
                {item.meta.code} • {item.meta.name}
              </p>
              <p className="text-lg font-extrabold text-slate-900 dark:text-white mt-1">
                {item.meta.symbol}
                {formatNumberIN(item.value, 2)}
              </p>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                1 INR = {item.rate.toFixed(4)} {item.meta.code}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
