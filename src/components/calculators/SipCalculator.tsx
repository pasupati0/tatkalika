import React, { useMemo } from 'react';
import {
  calculateSip,
  type SipFrequency,
  type SipInput,
  type StepUpType,
} from '@/engines/sip';
import { useLocalStore } from '@/hooks/useLocalStore';
import { formatINR, formatINRCompact, formatPercent } from '@/utils/formatters';
import { SvgGrowthAreaChart } from '@/components/common/SvgCharts';

const DEFAULT_SIP: SipInput = {
  sipAmount: 15_000,
  frequency: 'monthly',
  lumpsumAmount: 100_000,
  expectedAnnualReturn: 12,
  tenureYears: 15,
  stepUpType: 'percent',
  stepUpValue: 10,
  inflationRate: 6,
  applyInflationAdjustment: false,
  applyLtcgTax: true,
};

export const SipCalculator: React.FC = () => {
  const [form, setForm, resetForm] = useLocalStore<SipInput>('sip_state', DEFAULT_SIP);
  const result = useMemo(() => calculateSip(form), [form]);

  const update = <K extends keyof SipInput>(key: K, val: SipInput[K]) => {
    setForm((prev) => ({ ...prev, [key]: val }));
  };

  const headlineCorpus = form.applyInflationAdjustment
    ? form.applyLtcgTax
      ? result.postTaxRealCorpus
      : result.realCorpus
    : form.applyLtcgTax
      ? result.postTaxCorpus
      : result.nominalCorpus;

  const chartData = useMemo(
    () =>
      result.yearlyBreakdown.map((row) => ({
        year: row.year,
        invested: row.investedAmount,
        totalValue: form.applyInflationAdjustment ? row.corpusReal : row.corpusNominal,
      })),
    [result.yearlyBreakdown, form.applyInflationAdjustment]
  );

  return (
    <section className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Inputs */}
        <div className="lg:col-span-6 bg-white dark:bg-surface-cardDark rounded-2xl border border-orange-200/80 dark:border-slate-700 p-5 sm:p-6 shadow-sm space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">SIP &amp; Step-Up Plan</h2>
            <button
              type="button"
              onClick={resetForm}
              className="text-sm font-semibold text-brand-700 dark:text-orange-400 hover:underline"
            >
              Reset
            </button>
          </div>

          <div className="grid items-end grid-cols-2 gap-4">
            <div>
              <label htmlFor="sip-amt" className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                SIP Installment (₹)
              </label>
              <input
                id="sip-amt"
                type="number"
                min={0}
                step={500}
                value={form.sipAmount}
                onChange={(e) => update('sipAmount', Math.max(0, Number(e.target.value)))}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-brand-50/40 dark:bg-slate-900 px-3 py-2.5 tabular-nums font-semibold"
              />
            </div>
            <div>
              <label htmlFor="sip-freq" className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                Frequency
              </label>
              <select
                id="sip-freq"
                value={form.frequency}
                onChange={(e) => update('frequency', e.target.value as SipFrequency)}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-brand-50/40 dark:bg-slate-900 px-3 py-2.5"
              >
                <option value="monthly">Monthly SIP</option>
                <option value="quarterly">Quarterly SIP</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="sip-lumpsum" className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
              Initial Lumpsum Investment (₹ — Optional Hybrid)
            </label>
            <input
              id="sip-lumpsum"
              type="number"
              min={0}
              step={10000}
              value={form.lumpsumAmount}
              onChange={(e) => update('lumpsumAmount', Math.max(0, Number(e.target.value)))}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-brand-50/40 dark:bg-slate-900 px-3 py-2.5 tabular-nums font-semibold"
            />
          </div>

          <div className="grid items-end grid-cols-2 gap-4">
            <div>
              <div className="flex justify-between mb-1">
                <label htmlFor="sip-return" className="font-semibold text-slate-700 dark:text-slate-200">
                  Expected Return
                </label>
                <span className="font-bold tabular-nums text-brand-700 dark:text-orange-400">
                  {formatPercent(form.expectedAnnualReturn, 1)}
                </span>
              </div>
              <input
                id="sip-return"
                type="number"
                min={1}
                max={30}
                step={0.5}
                value={form.expectedAnnualReturn}
                onChange={(e) => update('expectedAnnualReturn', Math.max(0, Number(e.target.value)))}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-brand-50/40 dark:bg-slate-900 px-3 py-2 tabular-nums font-semibold"
              />
            </div>
            <div>
              <div className="flex justify-between mb-1">
                <label htmlFor="sip-years" className="font-semibold text-slate-700 dark:text-slate-200">
                  Duration (Years)
                </label>
                <span className="font-bold tabular-nums text-brand-700 dark:text-orange-400">
                  {form.tenureYears} Yrs
                </span>
              </div>
              <input
                id="sip-years"
                type="number"
                min={1}
                max={50}
                value={form.tenureYears}
                onChange={(e) => update('tenureYears', Math.max(1, Math.min(50, Number(e.target.value))))}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-brand-50/40 dark:bg-slate-900 px-3 py-2 tabular-nums font-semibold"
              />
            </div>
          </div>

          {/* Step-Up Controls */}
          <div className="grid items-end grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-orange-100 dark:border-slate-700">
            <div>
              <label htmlFor="sip-step-type" className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                Annual Step-Up Mode
              </label>
              <select
                id="sip-step-type"
                value={form.stepUpType}
                onChange={(e) => update('stepUpType', e.target.value as StepUpType)}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-brand-50/40 dark:bg-slate-900 px-3 py-2.5"
              >
                <option value="none">No Step-Up (Flat SIP)</option>
                <option value="percent">Annual % Step-Up</option>
                <option value="fixed">Annual Fixed ₹ Increment</option>
              </select>
            </div>
            {form.stepUpType !== 'none' && (
              <div>
                <label htmlFor="sip-step-val" className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                  {form.stepUpType === 'percent' ? 'Yearly Step-Up (%)' : 'Yearly Increment (₹)'}
                </label>
                <input
                  id="sip-step-val"
                  type="number"
                  min={0}
                  step={form.stepUpType === 'percent' ? 1 : 500}
                  value={form.stepUpValue}
                  onChange={(e) => update('stepUpValue', Math.max(0, Number(e.target.value)))}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-brand-50/40 dark:bg-slate-900 px-3 py-2.5 tabular-nums font-semibold"
                />
              </div>
            )}
          </div>

          {/* Inflation & LTCG Toggles */}
          <div className="space-y-3 pt-2 border-t border-orange-100 dark:border-slate-700">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="inline-flex items-center gap-2.5 cursor-pointer font-semibold">
                <input
                  type="checkbox"
                  checked={form.applyInflationAdjustment}
                  onChange={(e) => update('applyInflationAdjustment', e.target.checked)}
                  className="h-4 w-4 accent-brand-600 rounded"
                />
                <span>Show Inflation-Adjusted (Real) Value</span>
              </label>
              {form.applyInflationAdjustment && (
                <div className="flex items-center gap-2">
                  <label htmlFor="sip-inf" className="text-sm font-semibold">Inflation %:</label>
                  <input
                    id="sip-inf"
                    type="number"
                    min={0}
                    max={15}
                    step={0.5}
                    value={form.inflationRate}
                    onChange={(e) => update('inflationRate', Math.max(0, Number(e.target.value)))}
                    className="w-20 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-2 py-1 tabular-nums"
                  />
                </div>
              )}
            </div>

            <label className="inline-flex items-center gap-2.5 cursor-pointer font-semibold">
              <input
                type="checkbox"
                checked={form.applyLtcgTax}
                onChange={(e) => update('applyLtcgTax', e.target.checked)}
                className="h-4 w-4 accent-brand-600 rounded"
              />
              <span>Deduct 12.5% Equity LTCG Tax (above ₹1.25L exemption)</span>
            </label>
          </div>
        </div>

        {/* Summary + Growth Area Chart */}
        <div className="lg:col-span-6 space-y-5">
          <div className="bg-gradient-to-br from-brand-600 to-brand-700 text-white rounded-2xl p-6 shadow-md">
            <p className="text-sm font-medium text-orange-100">
              {form.applyInflationAdjustment ? 'Real (Today’s Purchasing Power) ' : 'Projected '}
              {form.applyLtcgTax ? 'Post-Tax Corpus' : 'Maturity Value'}
            </p>
            <p className="text-3xl sm:text-4xl font-extrabold tabular-nums mt-1">
              {formatINR(headlineCorpus)}
            </p>
            <p className="text-sm text-orange-100 mt-1 tabular-nums">
              ({formatINRCompact(headlineCorpus)} • {result.wealthMultiplier.toFixed(2)}× invested capital)
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-5 pt-4 border-t border-white/20 tabular-nums">
              <div>
                <p className="text-sm text-orange-100">Invested</p>
                <p className="text-base font-bold">{formatINRCompact(result.totalInvested)}</p>
              </div>
              <div>
                <p className="text-sm text-orange-100">Est. Gains</p>
                <p className="text-base font-bold">{formatINRCompact(result.estimatedReturns)}</p>
              </div>
              <div>
                <p className="text-sm text-orange-100">Est. LTCG Tax</p>
                <p className="text-base font-bold">{formatINRCompact(result.estimatedLtcgTax)}</p>
              </div>
            </div>
          </div>

          <div className="bg-white dark:bg-surface-cardDark rounded-2xl border border-orange-200/80 dark:border-slate-700 p-5 shadow-sm">
            <h3 className="text-base font-bold text-slate-900 dark:text-white mb-3">
              Wealth Growth Trajectory ({form.tenureYears} Years)
            </h3>
            <SvgGrowthAreaChart
              data={chartData}
              valueLabel={form.applyInflationAdjustment ? 'Real Corpus Value' : 'Nominal Corpus Value'}
            />
          </div>

          <div className="rounded-xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 p-4 text-sm text-slate-700 dark:text-slate-300">
            <strong>SEBI Standard Risk Disclaimer:</strong> Mutual Fund investments are subject to market risks, read all scheme related documents carefully. Projected returns are illustrative and not guaranteed.
          </div>
        </div>
      </div>
    </section>
  );
};
