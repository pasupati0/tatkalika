import React, { useMemo } from 'react';
import {
  calculateRemittance,
  RBI_LRS_CAP_USD,
  SUPPORTED_CURRENCIES,
  type ConversionDirection,
  type CurrencyCode,
  type RemittanceInput,
  type RemittancePurpose,
} from '@/engines/remittance';
import { useLocalStore } from '@/hooks/useLocalStore';
import { formatINR, formatNumberIN, formatPercent } from '@/utils/formatters';

const DEFAULT_REMIT: RemittanceInput = {
  amount: 15_000,
  direction: 'fx_to_inr',
  currency: 'USD',
  interbankRateInr: 86.5,
  usdInrRate: 86.5,
  bankMarkupPercent: 1.5,
  wireFeeInr: 1_000,
  purpose: 'other_lrs',
  priorFyRemittanceInr: 0,
  priorFyLrsUsedUsd: 0,
};

export const RemittanceCalculator: React.FC = () => {
  const [form, setForm, resetForm] = useLocalStore<RemittanceInput>('remittance_state', DEFAULT_REMIT);
  const result = useMemo(() => calculateRemittance(form), [form]);

  const currencyMeta =
    SUPPORTED_CURRENCIES.find((c) => c.code === form.currency) ?? SUPPORTED_CURRENCIES[0];

  const update = <K extends keyof RemittanceInput>(key: K, val: RemittanceInput[K]) => {
    setForm((prev) => ({ ...prev, [key]: val }));
  };

  const handleCurrencyChange = (code: CurrencyCode) => {
    const meta = SUPPORTED_CURRENCIES.find((c) => c.code === code) ?? SUPPORTED_CURRENCIES[0];
    setForm((prev) => ({
      ...prev,
      currency: code,
      interbankRateInr: meta.defaultInrRate,
      usdInrRate: code === 'USD' ? meta.defaultInrRate : prev.usdInrRate,
    }));
  };

  const lrsPercentUsed = Math.min(100, (result.totalFyLrsUsedUsd / RBI_LRS_CAP_USD) * 100);

  return (
    <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Inputs */}
      <div className="lg:col-span-7 min-w-0 bg-white dark:bg-surface-cardDark rounded-2xl border border-orange-200/80 dark:border-slate-700 p-5 sm:p-6 shadow-sm space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            Outward Remittance &amp; LRS Details
          </h2>
          <button
            type="button"
            onClick={resetForm}
            className="text-sm font-semibold text-brand-700 dark:text-orange-400 hover:underline"
          >
            Reset
          </button>
        </div>

        {/* Direction Toggle */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 p-1 rounded-xl bg-brand-50 dark:bg-slate-900 border border-orange-200/70 dark:border-slate-700">
          {(['fx_to_inr', 'inr_to_fx'] as ConversionDirection[]).map((dir) => (
            <button
              key={dir}
              type="button"
              onClick={() => update('direction', dir)}
              className={`py-2 px-3 rounded-lg font-bold transition-colors ${
                form.direction === dir
                  ? 'bg-brand-600 text-white'
                  : 'text-slate-700 dark:text-slate-300 hover:bg-orange-100 dark:hover:bg-slate-800'
              }`}
            >
              {dir === 'fx_to_inr' ? `Send ${form.currency} → Cost in INR` : `INR Budget → Receive ${form.currency}`}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="rem-cur" className="block font-semibold mb-1">Destination Currency</label>
            <select
              id="rem-cur"
              value={form.currency}
              onChange={(e) => handleCurrencyChange(e.target.value as CurrencyCode)}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-brand-50/40 dark:bg-slate-900 px-3 py-2.5"
            >
              {SUPPORTED_CURRENCIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.code} ({c.symbol}) – {c.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="rem-amt" className="block font-semibold mb-1">
              {form.direction === 'fx_to_inr' ? `Amount to Remit (${form.currency})` : 'INR Budget (₹)'}
            </label>
            <input
              id="rem-amt"
              type="number"
              min={0}
              step={form.direction === 'fx_to_inr' ? 500 : 10000}
              value={form.amount}
              onChange={(e) => update('amount', Math.max(0, Number(e.target.value)))}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-brand-50/40 dark:bg-slate-900 px-3 py-2.5 tabular-nums font-semibold"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label htmlFor="rem-rate" className="block font-semibold mb-1">
              Interbank Rate (1 {form.currency} = ₹)
            </label>
            <input
              id="rem-rate"
              type="number"
              min={0.1}
              step={0.05}
              value={form.interbankRateInr}
              onChange={(e) => update('interbankRateInr', Math.max(0.1, Number(e.target.value)))}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-brand-50/40 dark:bg-slate-900 px-3 py-2 tabular-nums font-semibold"
            />
          </div>
          <div>
            <label htmlFor="rem-markup" className="block font-semibold mb-1">Bank FX Spread (%)</label>
            <input
              id="rem-markup"
              type="number"
              min={0}
              max={10}
              step={0.1}
              value={form.bankMarkupPercent}
              onChange={(e) => update('bankMarkupPercent', Math.max(0, Number(e.target.value)))}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-brand-50/40 dark:bg-slate-900 px-3 py-2 tabular-nums font-semibold"
            />
          </div>
          <div>
            <label htmlFor="rem-wire" className="block font-semibold mb-1">SWIFT Wire Fee (₹)</label>
            <input
              id="rem-wire"
              type="number"
              min={0}
              step={100}
              value={form.wireFeeInr}
              onChange={(e) => update('wireFeeInr', Math.max(0, Number(e.target.value)))}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-brand-50/40 dark:bg-slate-900 px-3 py-2 tabular-nums font-semibold"
            />
          </div>
        </div>

        {/* TCS Purpose (Finance Act 2026 — Section 394(1)) */}
        <div className="pt-2 border-t border-orange-100 dark:border-slate-700 space-y-4">
          <div>
            <label htmlFor="rem-purpose" className="block font-semibold mb-1">
              LRS Purpose (Section 394(1) TCS — w.e.f. 1 April 2026)
            </label>
            <select
              id="rem-purpose"
              value={form.purpose}
              onChange={(e) => update('purpose', e.target.value as RemittancePurpose)}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-brand-50/40 dark:bg-slate-900 px-3 py-2.5"
            >
              <option value="other_lrs">Investments, Gifts, Property &amp; Other LRS (0% ≤ ₹10L, 20% above)</option>
              <option value="education_self_or_medical">Self-Funded Education or Medical Treatment (0% ≤ ₹10L, 2% above)</option>
              <option value="education_loan">Education via Section 80E Loan (0% TCS)</option>
              <option value="overseas_tour">Overseas Tour Package (2% TCS from ₹1)</option>
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="rem-prior-inr" className="block font-semibold mb-1">
                Prior FY LRS Remitted (INR — for ₹10L TCS threshold)
              </label>
              <input
                id="rem-prior-inr"
                type="number"
                min={0}
                step={50000}
                value={form.priorFyRemittanceInr}
                onChange={(e) => update('priorFyRemittanceInr', Math.max(0, Number(e.target.value)))}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-brand-50/40 dark:bg-slate-900 px-3 py-2 tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="rem-prior-usd" className="block font-semibold mb-1">
                Prior FY LRS Used (USD — for $250k RBI Cap)
              </label>
              <input
                id="rem-prior-usd"
                type="number"
                min={0}
                step={1000}
                value={form.priorFyLrsUsedUsd}
                onChange={(e) => update('priorFyLrsUsedUsd', Math.max(0, Number(e.target.value)))}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-brand-50/40 dark:bg-slate-900 px-3 py-2 tabular-nums"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Results & LRS Cap Meter */}
      <div className="lg:col-span-5 min-w-0 space-y-5">
        <div className="bg-gradient-to-br from-brand-600 to-brand-700 text-white rounded-2xl p-6 shadow-md">
          <p className="text-sm font-medium text-orange-100">Total Cash Outflow (incl. GST &amp; TCS)</p>
          <p className="text-3xl sm:text-4xl font-extrabold tabular-nums mt-1">
            {formatINR(result.totalCashOutflowInr)}
          </p>
          <p className="text-sm text-orange-100 mt-1 tabular-nums">
            Beneficiary Receives:{' '}
            <strong>
              {currencyMeta.symbol}
              {formatNumberIN(result.fxAmount, 2)} {form.currency}
            </strong>
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-4 pt-4 border-t border-white/20 tabular-nums">
            <div>
              <p className="text-sm text-orange-100">Bank Effective Rate</p>
              <p className="text-base font-bold">₹{result.effectiveBankRateInr.toFixed(2)}/{form.currency}</p>
            </div>
            <div>
              <p className="text-sm text-orange-100">Hidden Fee + GST Drag</p>
              <p className="text-base font-bold">{formatPercent(result.effectiveCostPercent)}</p>
            </div>
          </div>
        </div>

        {/* Itemized Cost Table */}
        <div className="bg-white dark:bg-surface-cardDark rounded-2xl border border-orange-200/80 dark:border-slate-700 p-5 shadow-sm space-y-3 tabular-nums">
          <h3 className="text-base font-bold text-slate-900 dark:text-white">Cost &amp; Tax Breakdown</h3>
          <div className="space-y-2 text-sm">
            <div className="flex flex-wrap justify-between gap-x-3 gap-y-0.5">
              <span>Interbank Base Value:</span>
              <span className="font-semibold">{formatINR(result.grossInrAmount)}</span>
            </div>
            <div className="flex flex-wrap justify-between gap-x-3 gap-y-0.5">
              <span>Bank FX Markup ({form.bankMarkupPercent}%):</span>
              <span className="font-semibold text-brand-700 dark:text-orange-400">
                {formatINR(result.bankMarkupCostInr)}
              </span>
            </div>
            <div className="flex flex-wrap justify-between gap-x-3 gap-y-0.5">
              <span>SWIFT Wire Fee + 18% GST:</span>
              <span className="font-semibold">{formatINR(result.wireFeeInr + result.wireFeeGstInr)}</span>
            </div>
            <div className="flex flex-wrap justify-between gap-x-3 gap-y-0.5">
              <span>Rule 32(2)(b) Forex Conversion GST:</span>
              <span className="font-semibold">{formatINR(result.forexConversionGstInr, 2)}</span>
            </div>
            <div className="flex flex-wrap justify-between gap-x-3 gap-y-0.5 pt-2 border-t border-orange-100 dark:border-slate-700">
              <span>
                Section 394(1) TCS ({result.tcsRateApplied}%):
                <span className="block text-sm text-slate-500">Claimable as tax credit in ITR</span>
              </span>
              <span className="font-bold text-brand-700 dark:text-orange-400">
                {formatINR(result.tcsAmountInr)}
              </span>
            </div>
          </div>
        </div>

        {/* RBI LRS $250,000 Cap Tracker */}
        <div
          className={`rounded-2xl border p-5 space-y-2.5 tabular-nums ${
            result.exceedsLrsCap
              ? 'bg-red-50 dark:bg-red-950/40 border-red-300 dark:border-red-800'
              : 'bg-white dark:bg-surface-cardDark border-orange-200/80 dark:border-slate-700'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold">RBI LRS Annual Cap ($250,000 / PAN)</h3>
            <span className="text-sm font-bold">{lrsPercentUsed.toFixed(1)}% Used</span>
          </div>
          <div className="w-full h-3 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
            <div
              className={`h-full rounded-full ${result.exceedsLrsCap ? 'bg-red-600' : 'bg-brand-600'}`}
              style={{ width: `${lrsPercentUsed}%` }}
            />
          </div>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Cumulative FY LRS: <strong>${formatNumberIN(result.totalFyLrsUsedUsd, 0)}</strong> • Remaining:{' '}
            <strong>${formatNumberIN(result.lrsRemainingUsd, 0)}</strong>
          </p>
          {result.exceedsLrsCap && (
            <p className="text-sm font-bold text-red-700 dark:text-red-300">
              Warning: Exceeds RBI $250,000 per-PAN FY LRS limit. Prior RBI approval is mandatory.
            </p>
          )}
        </div>
      </div>
    </section>
  );
};
