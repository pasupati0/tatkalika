import React, { useMemo, useState } from 'react';
import {
  calculateGst,
  GST_2_SLABS,
  INDIAN_JURISDICTIONS,
  type GstInput,
  type GstMode,
} from '@/engines/gst';
import { useLocalStore } from '@/hooks/useLocalStore';
import { formatINR, formatINRCompact } from '@/utils/formatters';
import { SvgDonutChart } from '@/components/common/SvgCharts';

const DEFAULT_GST: GstInput = {
  amount: 100_000,
  rate: 18,
  mode: 'exclusive',
  originCode: '27', // Maharashtra
  destinationCode: '27',
  isRcm: false,
};

export const GstCalculator: React.FC = () => {
  const [form, setForm, resetForm] = useLocalStore<GstInput>('gst_state', DEFAULT_GST);
  const [supplyMode, setSupplyMode] = useState<'intra' | 'inter'>(() =>
    form.originCode !== form.destinationCode ? 'inter' : 'intra'
  );

  const effectiveForm = useMemo<GstInput>(
    () =>
      supplyMode === 'intra'
        ? { ...form, destinationCode: form.originCode }
        : form,
    [form, supplyMode]
  );

  const result = useMemo(() => calculateGst(effectiveForm), [effectiveForm]);

  const update = <K extends keyof GstInput>(key: K, val: GstInput[K]) => {
    setForm((prev) => ({ ...prev, [key]: val }));
  };

  const handleSelectSupplyMode = (nextMode: 'intra' | 'inter') => {
    setSupplyMode(nextMode);
    if (nextMode === 'intra') {
      setForm((prev) => ({ ...prev, destinationCode: prev.originCode }));
    } else {
      setForm((prev) => ({
        ...prev,
        destinationCode:
          prev.destinationCode === prev.originCode
            ? prev.originCode === '27'
              ? '29'
              : '27'
            : prev.destinationCode,
      }));
    }
  };

  return (
    <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Inputs */}
      <div className="lg:col-span-7 bg-white dark:bg-surface-cardDark rounded-2xl border border-orange-200/80 dark:border-slate-700 p-5 sm:p-6 shadow-sm space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">GST 2.0 Invoice Details</h2>
          <button
            type="button"
            onClick={() => {
              setSupplyMode('intra');
              resetForm();
            }}
            className="text-sm font-semibold text-brand-700 dark:text-orange-400 hover:underline"
          >
            Reset
          </button>
        </div>

        {/* Mode Toggle */}
        <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-brand-50 dark:bg-slate-900 border border-orange-200/70 dark:border-slate-700">
          {(['exclusive', 'inclusive'] as GstMode[]).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => update('mode', mode)}
              className={`py-2.5 px-3 rounded-lg font-bold transition-colors ${
                form.mode === mode
                  ? 'bg-brand-600 text-white shadow-sm'
                  : 'text-slate-700 dark:text-slate-300 hover:bg-orange-100 dark:hover:bg-slate-800'
              }`}
            >
              {mode === 'exclusive' ? 'Add GST (Exclusive)' : 'Remove GST (Inclusive)'}
            </button>
          ))}
        </div>

        {/* Amount */}
        <div className="space-y-1.5">
          <label htmlFor="gst-amount" className="block font-semibold text-slate-700 dark:text-slate-200">
            {form.mode === 'exclusive' ? 'Base Taxable Value (₹)' : 'Total Invoice Amount incl. GST (₹)'}
          </label>
          <input
            id="gst-amount"
            type="number"
            min={0}
            step={100}
            value={form.amount}
            onChange={(e) => update('amount', Math.max(0, Number(e.target.value)))}
            className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-brand-50/40 dark:bg-slate-900 px-3.5 py-2.5 tabular-nums font-semibold text-slate-900 dark:text-white focus:border-brand-600 outline-none"
          />
        </div>

        {/* GST 2.0 Slabs + Always-Editable Rate Input */}
        <div className="space-y-2.5">
          <label htmlFor="gst-rate-input" className="block font-semibold text-slate-700 dark:text-slate-200">
            GST 2.0 Tax Slab (%)
          </label>
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
            {GST_2_SLABS.map((slab) => (
              <button
                key={slab.rate}
                type="button"
                onClick={() => update('rate', slab.rate)}
                className={`py-2 px-2 rounded-xl border font-bold tabular-nums transition-colors ${
                  form.rate === slab.rate
                    ? 'bg-brand-600 text-white border-brand-600'
                    : 'bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 border-slate-300 dark:border-slate-600 hover:border-brand-500'
                }`}
              >
                {slab.rate}%
              </button>
            ))}
          </div>
          <input
            id="gst-rate-input"
            type="number"
            min={0}
            max={100}
            step={0.25}
            value={form.rate}
            onChange={(e) => update('rate', Math.max(0, Number(e.target.value)))}
            className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-brand-50/40 dark:bg-slate-900 px-3.5 py-2.5 tabular-nums font-semibold text-slate-900 dark:text-white focus:border-brand-600 outline-none"
          />
        </div>

        {/* Supply Type Toggle: Intra-State vs Inter-State */}
        <div className="space-y-3 pt-2 border-t border-orange-100 dark:border-slate-700">
          <span className="block font-semibold text-slate-700 dark:text-slate-200">
            Supply Type
          </span>
          <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-brand-50 dark:bg-slate-900 border border-orange-200/70 dark:border-slate-700">
            <button
              type="button"
              onClick={() => handleSelectSupplyMode('intra')}
              className={`py-2.5 px-3 rounded-lg font-bold transition-colors ${
                supplyMode === 'intra'
                  ? 'bg-brand-600 text-white shadow-sm'
                  : 'text-slate-700 dark:text-slate-300 hover:bg-orange-100 dark:hover:bg-slate-800'
              }`}
            >
              Intra-State
            </button>
            <button
              type="button"
              onClick={() => handleSelectSupplyMode('inter')}
              className={`py-2.5 px-3 rounded-lg font-bold transition-colors ${
                supplyMode === 'inter'
                  ? 'bg-brand-600 text-white shadow-sm'
                  : 'text-slate-700 dark:text-slate-300 hover:bg-orange-100 dark:hover:bg-slate-800'
              }`}
            >
              Inter-State
            </button>
          </div>

          {supplyMode === 'inter' && (
            <div className="grid items-end grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
              <div>
                <label htmlFor="gst-origin" className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                  Supplier State / UT (Origin)
                </label>
                <select
                  id="gst-origin"
                  value={form.originCode}
                  onChange={(e) => update('originCode', e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-brand-50/40 dark:bg-slate-900 px-3 py-2.5 text-slate-900 dark:text-white"
                >
                  {INDIAN_JURISDICTIONS.map((j) => (
                    <option key={j.code} value={j.code}>
                      {j.code} – {j.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="gst-dest" className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                  Place of Supply (Destination)
                </label>
                <select
                  id="gst-dest"
                  value={form.destinationCode}
                  onChange={(e) => update('destinationCode', e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-brand-50/40 dark:bg-slate-900 px-3 py-2.5 text-slate-900 dark:text-white"
                >
                  {INDIAN_JURISDICTIONS.map((j) => (
                    <option key={j.code} value={j.code}>
                      {j.code} – {j.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}
        </div>

        {/* RCM Toggle */}
        <label className="flex items-start gap-3 p-3.5 rounded-xl bg-brand-50/70 dark:bg-slate-900 border border-orange-200/70 dark:border-slate-700 cursor-pointer">
          <input
            type="checkbox"
            checked={form.isRcm}
            onChange={(e) => update('isRcm', e.target.checked)}
            className="mt-1 h-4 w-4 accent-brand-600 rounded"
          />
          <div>
            <span className="font-bold text-slate-900 dark:text-white block">
              Reverse Charge Mechanism (RCM) Applicable
            </span>
            <span className="text-sm text-slate-600 dark:text-slate-400">
              Recipient deposits GST directly to the government in cash; supplier invoice excludes tax collection.
            </span>
          </div>
        </label>
      </div>

      {/* Results */}
      <div className="lg:col-span-5 space-y-5">
        <div className="bg-gradient-to-br from-brand-600 to-brand-700 text-white rounded-2xl p-6 shadow-md">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-medium text-orange-100">
              {result.isRcm ? 'Payable to Supplier (RCM)' : 'Total Invoice Value'}
            </span>
            <span className="px-2.5 py-0.5 rounded-full text-sm font-bold bg-white/20 uppercase">
              {result.supplyType === 'inter_state'
                ? 'Inter-State (IGST)'
                : result.supplyType === 'intra_ut'
                  ? 'Intra-UT (CGST+UTGST)'
                  : 'Intra-State (CGST+SGST)'}
            </span>
          </div>
          <p className="text-3xl sm:text-4xl font-extrabold tabular-nums mt-1">
            {formatINR(result.payableToSupplier, 2)}
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4 mt-5 pt-4 border-t border-white/20 tabular-nums">
            <div>
              <p className="text-sm text-orange-100">Taxable Base Value</p>
              <p className="text-lg font-bold">{formatINR(result.baseAmount, 2)}</p>
            </div>
            <div>
              <p className="text-sm text-orange-100">Total GST ({form.rate}%)</p>
              <p className="text-lg font-bold">{formatINR(result.totalGst, 2)}</p>
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-surface-cardDark rounded-2xl border border-orange-200/80 dark:border-slate-700 p-5 shadow-sm space-y-5">
          <SvgDonutChart
            centerLabel="Gross Value"
            centerValue={formatINRCompact(result.grossAmount)}
            slices={
              result.supplyType === 'inter_state'
                ? [
                    { label: 'Base Value', value: result.baseAmount, color: '#EA580C' },
                    { label: `IGST (${result.igstRate}%)`, value: result.igstAmount, color: '#FDBA74' },
                  ]
                : result.supplyType === 'intra_ut'
                  ? [
                      { label: 'Base Value', value: result.baseAmount, color: '#EA580C' },
                      { label: `CGST (${result.cgstRate}%)`, value: result.cgstAmount, color: '#F97316' },
                      { label: `UTGST (${result.utgstRate}%)`, value: result.utgstAmount, color: '#FDBA74' },
                    ]
                  : [
                      { label: 'Base Value', value: result.baseAmount, color: '#EA580C' },
                      { label: `CGST (${result.cgstRate}%)`, value: result.cgstAmount, color: '#F97316' },
                      { label: `SGST (${result.sgstRate}%)`, value: result.sgstAmount, color: '#FDBA74' },
                    ]
            }
          />

          {result.isRcm && (
            <div className="rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-800 p-4 text-sm text-amber-900 dark:text-amber-200 tabular-nums">
              <strong>RCM Tax Liability (Recipient):</strong> Deposit{' '}
              <strong>{formatINR(result.rcmPayableByRecipient, 2)}</strong> directly via Electronic Cash Ledger.
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
