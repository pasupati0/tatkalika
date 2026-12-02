import React, { useMemo, useState } from 'react';
import {
  calculateEmi,
  calculateNoCostEmi,
  type EmiInput,
  type NoCostEmiInput,
  type PrepaymentStrategy,
} from '@/engines/emi';
import { useLocalStore } from '@/hooks/useLocalStore';
import { formatINR, formatINRCompact, formatPercent, downloadCSV } from '@/utils/formatters';
import { SvgDonutChart } from '@/components/common/SvgCharts';

type EmiMode = 'standard' | 'no_cost';

const DEFAULT_EMI: EmiInput = {
  principal: 5_000_000,
  annualRate: 8.5,
  tenureMonths: 240,
  processingFeeType: 'percent',
  processingFeeValue: 0.5,
  lumpSumPrepayment: 0,
  lumpSumMonth: 24,
  recurringPrepayment: 0,
  recurringFrequency: 'yearly',
  prepaymentStrategy: 'tenure_reduction',
  rateResetMonth: 0,
  newAnnualRate: 9.25,
};

const DEFAULT_NO_COST: NoCostEmiInput = {
  productPrice: 60_000,
  bankAnnualRate: 15,
  tenureMonths: 6,
  processingFeeType: 'flat',
  processingFeeValue: 199,
};

const NO_COST_TENURES = [3, 6, 9, 12, 18, 24];

export const EmiCalculator: React.FC = () => {
  const [mode, setMode] = useLocalStore<EmiMode>('emi_mode', 'standard');
  const [form, setForm, resetForm] = useLocalStore<EmiInput>('emi_state', DEFAULT_EMI);
  const [noCostForm, setNoCostForm, resetNoCostForm] = useLocalStore<NoCostEmiInput>(
    'emi_nocost_state',
    DEFAULT_NO_COST
  );

  const [tenureUnit, setTenureUnit] = useState<'years' | 'months'>('years');
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [scheduleView, setScheduleView] = useState<'yearly' | 'monthly'>('yearly');
  const [showSchedule, setShowSchedule] = useState(false);

  const result = useMemo(() => calculateEmi(form), [form]);
  const noCostResult = useMemo(() => calculateNoCostEmi(noCostForm), [noCostForm]);

  const update = <K extends keyof EmiInput>(key: K, val: EmiInput[K]) => {
    setForm((prev) => ({ ...prev, [key]: val }));
  };

  const updateNoCost = <K extends keyof NoCostEmiInput>(key: K, val: NoCostEmiInput[K]) => {
    setNoCostForm((prev) => ({ ...prev, [key]: val }));
  };

  const handleExportCsv = () => {
    if (mode === 'no_cost') {
      downloadCSV(
        'ganaka-no-cost-emi-schedule.csv',
        [
          'Month',
          'Opening Balance (INR)',
          'Principal (INR)',
          'Bank Interest (INR)',
          '18% GST on Interest (INR)',
          'Base EMI (INR)',
          'Total Monthly Outflow (INR)',
          'Closing Balance (INR)',
        ],
        noCostResult.monthlySchedule.map((r) => [
          r.month,
          r.openingBalance.toFixed(2),
          r.principalComponent.toFixed(2),
          r.interestComponent.toFixed(2),
          r.gstOnInterest.toFixed(2),
          r.baseEmi.toFixed(2),
          r.totalMonthlyOutflow.toFixed(2),
          r.closingBalance.toFixed(2),
        ])
      );
      return;
    }

    if (scheduleView === 'yearly') {
      downloadCSV(
        'ganaka-emi-yearly-schedule.csv',
        ['Year', 'Opening Balance (INR)', 'Total EMI (INR)', 'Principal (INR)', 'Interest (INR)', 'Prepayment (INR)', 'Closing Balance (INR)'],
        result.yearlySchedule.map((r) => [
          r.year,
          r.openingBalance.toFixed(2),
          r.totalEmi.toFixed(2),
          r.totalPrincipal.toFixed(2),
          r.totalInterest.toFixed(2),
          r.totalPrepayment.toFixed(2),
          r.closingBalance.toFixed(2),
        ])
      );
    } else {
      downloadCSV(
        'ganaka-emi-monthly-schedule.csv',
        ['Month', 'Rate (%)', 'Opening Balance (INR)', 'EMI Paid (INR)', 'Principal (INR)', 'Interest (INR)', 'Prepayment (INR)', 'Closing Balance (INR)'],
        result.monthlySchedule.map((r) => [
          r.month,
          r.appliedRate.toFixed(2),
          r.openingBalance.toFixed(2),
          r.emiPaid.toFixed(2),
          r.principalPaid.toFixed(2),
          r.interestPaid.toFixed(2),
          r.prepaymentPaid.toFixed(2),
          r.closingBalance.toFixed(2),
        ])
      );
    }
  };

  return (
    <section className="space-y-6">
      {/* Mode Switcher: Standard Loan EMI vs Indian Bank No-Cost EMI */}
      <div className="grid grid-cols-2 gap-2 p-1.5 rounded-2xl bg-white dark:bg-surface-cardDark border border-orange-200/80 dark:border-slate-700 shadow-sm max-w-xl">
        <button
          type="button"
          onClick={() => setMode('standard')}
          className={`py-2.5 px-4 rounded-xl font-bold transition-colors ${
            mode === 'standard'
              ? 'bg-brand-600 text-white shadow-sm'
              : 'text-slate-700 dark:text-slate-300 hover:bg-brand-50 dark:hover:bg-slate-800'
          }`}
        >
          Standard Loan EMI
        </button>
        <button
          type="button"
          onClick={() => setMode('no_cost')}
          className={`py-2.5 px-4 rounded-xl font-bold transition-colors ${
            mode === 'no_cost'
              ? 'bg-brand-600 text-white shadow-sm'
              : 'text-slate-700 dark:text-slate-300 hover:bg-brand-50 dark:hover:bg-slate-800'
          }`}
        >
          No-Cost EMI
        </button>
      </div>

      {mode === 'standard' ? (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left Inputs Card */}
            <div className="lg:col-span-7 min-w-0 bg-white dark:bg-surface-cardDark rounded-2xl border border-orange-200/80 dark:border-slate-700 p-5 sm:p-6 shadow-sm space-y-5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">Loan Parameters</h2>
                <button
                  type="button"
                  onClick={resetForm}
                  className="text-sm font-semibold text-brand-700 dark:text-orange-400 hover:underline"
                >
                  Reset Defaults
                </button>
              </div>

              {/* Principal */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="emi-principal" className="font-semibold text-slate-700 dark:text-slate-200">
                    Loan Amount (Principal)
                  </label>
                  <span className="font-bold tabular-nums text-brand-700 dark:text-orange-400">
                    {formatINR(form.principal)}
                  </span>
                </div>
                <input
                  id="emi-principal"
                  type="number"
                  min={10000}
                  max={500000000}
                  step={50000}
                  value={form.principal}
                  onChange={(e) => update('principal', Math.max(0, Number(e.target.value)))}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-brand-50/40 dark:bg-slate-900 px-3.5 py-2.5 tabular-nums font-semibold text-slate-900 dark:text-white focus:border-brand-600 focus:ring-2 focus:ring-brand-500/30 outline-none"
                />
                <input
                  type="range"
                  aria-label="Loan Amount Slider"
                  min={100000}
                  max={50000000}
                  step={100000}
                  value={Math.min(50000000, form.principal)}
                  onChange={(e) => update('principal', Number(e.target.value))}
                  className="ganaka-slider"
                />
              </div>

              {/* Interest Rate */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="emi-rate" className="font-semibold text-slate-700 dark:text-slate-200">
                    Interest Rate (% p.a.)
                  </label>
                  <span className="font-bold tabular-nums text-brand-700 dark:text-orange-400">
                    {formatPercent(form.annualRate)}
                  </span>
                </div>
                <input
                  id="emi-rate"
                  type="number"
                  min={0.1}
                  max={36}
                  step={0.05}
                  value={form.annualRate}
                  onChange={(e) => update('annualRate', Math.max(0, Number(e.target.value)))}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-brand-50/40 dark:bg-slate-900 px-3.5 py-2.5 tabular-nums font-semibold text-slate-900 dark:text-white focus:border-brand-600 focus:ring-2 focus:ring-brand-500/30 outline-none"
                />
                <input
                  type="range"
                  aria-label="Interest Rate Slider"
                  min={5}
                  max={20}
                  step={0.1}
                  value={Math.min(20, Math.max(5, form.annualRate))}
                  onChange={(e) => update('annualRate', Number(e.target.value))}
                  className="ganaka-slider"
                />
              </div>

              {/* Tenure */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="emi-tenure" className="font-semibold text-slate-700 dark:text-slate-200">
                    Loan Tenure
                  </label>
                  <div className="inline-flex rounded-lg border border-orange-200 dark:border-slate-600 overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setTenureUnit('years')}
                      className={`px-3 py-1 font-semibold ${
                        tenureUnit === 'years'
                          ? 'bg-brand-600 text-white'
                          : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      Years
                    </button>
                    <button
                      type="button"
                      onClick={() => setTenureUnit('months')}
                      className={`px-3 py-1 font-semibold ${
                        tenureUnit === 'months'
                          ? 'bg-brand-600 text-white'
                          : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      Months
                    </button>
                  </div>
                </div>
                <input
                  id="emi-tenure"
                  type="number"
                  min={1}
                  max={tenureUnit === 'years' ? 40 : 480}
                  value={tenureUnit === 'years' ? Math.round((form.tenureMonths / 12) * 10) / 10 : form.tenureMonths}
                  onChange={(e) => {
                    const raw = Math.max(1, Number(e.target.value));
                    update('tenureMonths', tenureUnit === 'years' ? Math.round(raw * 12) : Math.round(raw));
                  }}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-brand-50/40 dark:bg-slate-900 px-3.5 py-2.5 tabular-nums font-semibold text-slate-900 dark:text-white focus:border-brand-600 outline-none"
                />
              </div>

              {/* Processing Fee + 18% GST */}
              <div className="grid items-end grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-orange-100 dark:border-slate-700">
                <div>
                  <label htmlFor="emi-pf-type" className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                    Processing Fee Basis
                  </label>
                  <select
                    id="emi-pf-type"
                    value={form.processingFeeType}
                    onChange={(e) => update('processingFeeType', e.target.value as 'percent' | 'flat')}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-brand-50/40 dark:bg-slate-900 px-3 py-2.5 text-slate-900 dark:text-white"
                  >
                    <option value="percent">% of Loan Principal</option>
                    <option value="flat">Flat Amount (₹)</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="emi-pf-val" className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                    {form.processingFeeType === 'percent' ? 'Processing Fee (%)' : 'Processing Fee (₹)'}
                  </label>
                  <input
                    id="emi-pf-val"
                    type="number"
                    min={0}
                    step={form.processingFeeType === 'percent' ? 0.1 : 500}
                    value={form.processingFeeValue}
                    onChange={(e) => update('processingFeeValue', Math.max(0, Number(e.target.value)))}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-brand-50/40 dark:bg-slate-900 px-3 py-2.5 tabular-nums font-semibold text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              {/* Prepayment & Rate Reset Accordion */}
              <div className="pt-2 border-t border-orange-100 dark:border-slate-700">
                <button
                  type="button"
                  onClick={() => setShowAdvanced((v) => !v)}
                  className="w-full flex items-center justify-between py-2 font-bold text-brand-700 dark:text-orange-400"
                >
                  <span>Prepayment &amp; Floating Rate Reset Simulator</span>
                  <span>{showAdvanced ? '▲ Hide' : '▼ Expand'}</span>
                </button>

                {showAdvanced && (
                  <div className="mt-3 space-y-4 bg-brand-50/60 dark:bg-slate-900/60 p-4 rounded-xl border border-orange-200/70 dark:border-slate-700">
                    <div className="grid items-end grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label htmlFor="emi-lump" className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                          Lump-Sum Part Prepayment (₹)
                        </label>
                        <input
                          id="emi-lump"
                          type="number"
                          min={0}
                          step={25000}
                          value={form.lumpSumPrepayment ?? 0}
                          onChange={(e) => update('lumpSumPrepayment', Math.max(0, Number(e.target.value)))}
                          className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-3 py-2 tabular-nums"
                        />
                      </div>
                      <div>
                        <label htmlFor="emi-lump-m" className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                          Prepayment At Month #
                        </label>
                        <input
                          id="emi-lump-m"
                          type="number"
                          min={1}
                          max={form.tenureMonths}
                          value={form.lumpSumMonth ?? 24}
                          onChange={(e) => update('lumpSumMonth', Math.max(1, Number(e.target.value)))}
                          className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-3 py-2 tabular-nums"
                        />
                      </div>
                    </div>

                    <div className="grid items-end grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label htmlFor="emi-rec" className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                          Recurring Extra Prepayment (₹)
                        </label>
                        <input
                          id="emi-rec"
                          type="number"
                          min={0}
                          step={5000}
                          value={form.recurringPrepayment ?? 0}
                          onChange={(e) => update('recurringPrepayment', Math.max(0, Number(e.target.value)))}
                          className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-3 py-2 tabular-nums"
                        />
                      </div>
                      <div>
                        <label htmlFor="emi-strat" className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                          Prepayment Strategy
                        </label>
                        <select
                          id="emi-strat"
                          value={form.prepaymentStrategy ?? 'tenure_reduction'}
                          onChange={(e) => update('prepaymentStrategy', e.target.value as PrepaymentStrategy)}
                          className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-3 py-2"
                        >
                          <option value="tenure_reduction">Reduce Loan Tenure (Max Savings)</option>
                          <option value="emi_reduction">Reduce Monthly EMI</option>
                        </select>
                      </div>
                    </div>

                    <div className="grid items-end grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-orange-200/60 dark:border-slate-700">
                      <div>
                        <label htmlFor="emi-reset-m" className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                          Rate Reset Month (0 = Off)
                        </label>
                        <input
                          id="emi-reset-m"
                          type="number"
                          min={0}
                          max={form.tenureMonths}
                          value={form.rateResetMonth ?? 0}
                          onChange={(e) => update('rateResetMonth', Math.max(0, Number(e.target.value)))}
                          className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-3 py-2 tabular-nums"
                        />
                      </div>
                      <div>
                        <label htmlFor="emi-new-rate" className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                          New Floating Rate (% p.a.)
                        </label>
                        <input
                          id="emi-new-rate"
                          type="number"
                          min={0.1}
                          max={36}
                          step={0.1}
                          value={form.newAnnualRate ?? 9.25}
                          onChange={(e) => update('newAnnualRate', Math.max(0, Number(e.target.value)))}
                          className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-3 py-2 tabular-nums"
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Right Summary & SVG Chart Card */}
            <div className="lg:col-span-5 min-w-0 space-y-5">
              <div className="bg-gradient-to-br from-brand-600 to-brand-700 text-white rounded-2xl p-6 shadow-md">
                <p className="text-sm font-medium text-orange-100">Monthly EMI</p>
                <p className="text-3xl sm:text-4xl font-extrabold tabular-nums mt-1">
                  {formatINR(result.monthlyEmi)}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4 mt-5 pt-4 border-t border-white/20">
                  <div>
                    <p className="text-sm text-orange-100">True APR (KFS)</p>
                    <p className="text-lg font-bold tabular-nums">{formatPercent(result.kfsNominalApr)}</p>
                  </div>
                  <div>
                    <p className="text-sm text-orange-100">Upfront Fee + 18% GST</p>
                    <p className="text-lg font-bold tabular-nums">{formatINR(result.totalUpfrontCharges)}</p>
                  </div>
                </div>
              </div>

              <div className="bg-white dark:bg-surface-cardDark rounded-2xl border border-orange-200/80 dark:border-slate-700 p-5 shadow-sm space-y-5 overflow-hidden">
                <SvgDonutChart
                  centerLabel="Total Outflow"
                  centerValue={formatINRCompact(result.actualTotalPayment + result.totalUpfrontCharges)}
                  slices={[
                    { label: 'Principal', value: form.principal, color: '#EA580C' },
                    { label: 'Total Interest', value: result.actualTotalInterest, color: '#FDBA74' },
                    { label: 'Fees + 18% GST', value: result.totalUpfrontCharges, color: '#64748B' },
                  ]}
                />

                {(result.interestSaved > 0 || result.monthsSaved > 0) && (
                  <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 p-4">
                    <p className="text-sm font-bold text-emerald-900 dark:text-emerald-300">
                      Prepayment Impact
                    </p>
                    <p className="text-sm text-emerald-800 dark:text-emerald-200 mt-1 tabular-nums">
                      You save <strong>{formatINR(result.interestSaved)}</strong> in interest and close the loan{' '}
                      <strong>{result.monthsSaved} months</strong> early ({result.actualTenureMonths} months total).
                    </p>
                  </div>
                )}

                <div className="text-sm text-slate-600 dark:text-slate-400 space-y-1.5 pt-3 border-t border-orange-100 dark:border-slate-700 tabular-nums">
                  <div className="flex justify-between gap-2">
                    <span>Processing Fee:</span>
                    <span className="font-semibold">{formatINR(result.processingFeeAmount)}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span>GST @ 18% on Processing Fee:</span>
                    <span className="font-semibold">{formatINR(result.processingFeeGst)}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span>Net Disbursed:</span>
                    <span className="font-semibold">{formatINR(result.netDisbursedAmount)}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Collapsible Amortization Schedule */}
          <div className="bg-white dark:bg-surface-cardDark rounded-2xl border border-orange-200/80 dark:border-slate-700 p-5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setShowSchedule((s) => !s)}
                className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2"
              >
                <span>Amortization Schedule ({result.actualTenureMonths} Months)</span>
                <span className="text-brand-600 dark:text-orange-400 text-sm">
                  {showSchedule ? '▲ Hide' : '▼ Show Table'}
                </span>
              </button>

              <div className="flex items-center gap-2">
                <div className="inline-flex rounded-lg border border-orange-200 dark:border-slate-600 overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setScheduleView('yearly')}
                    className={`px-3 py-1.5 font-semibold ${
                      scheduleView === 'yearly'
                        ? 'bg-brand-600 text-white'
                        : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    Yearly
                  </button>
                  <button
                    type="button"
                    onClick={() => setScheduleView('monthly')}
                    className={`px-3 py-1.5 font-semibold ${
                      scheduleView === 'monthly'
                        ? 'bg-brand-600 text-white'
                        : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    Monthly
                  </button>
                </div>
                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="px-3.5 py-1.5 rounded-lg bg-slate-900 dark:bg-brand-600 text-white font-semibold hover:opacity-90"
                >
                  Export CSV
                </button>
              </div>
            </div>

            {showSchedule && (
              <div className="mt-4 overflow-x-auto max-h-[420px]">
                <table className="w-full text-left border-collapse tabular-nums">
                  <thead className="sticky top-0 bg-brand-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200">
                    <tr>
                      <th className="p-2.5 border-b border-orange-200 dark:border-slate-700">
                        {scheduleView === 'yearly' ? 'Year' : 'Month'}
                      </th>
                      <th className="p-2.5 border-b border-orange-200 dark:border-slate-700">Opening</th>
                      <th className="p-2.5 border-b border-orange-200 dark:border-slate-700">Principal</th>
                      <th className="p-2.5 border-b border-orange-200 dark:border-slate-700">Interest</th>
                      <th className="p-2.5 border-b border-orange-200 dark:border-slate-700">Prepayment</th>
                      <th className="p-2.5 border-b border-orange-200 dark:border-slate-700">Closing</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {scheduleView === 'yearly'
                      ? result.yearlySchedule.map((row) => (
                          <tr key={row.year} className="hover:bg-brand-50/40 dark:hover:bg-slate-800/40">
                            <td className="p-2.5 font-semibold">Year {row.year}</td>
                            <td className="p-2.5">{formatINR(row.openingBalance)}</td>
                            <td className="p-2.5 text-emerald-700 dark:text-emerald-400">{formatINR(row.totalPrincipal)}</td>
                            <td className="p-2.5 text-brand-700 dark:text-orange-400">{formatINR(row.totalInterest)}</td>
                            <td className="p-2.5">{formatINR(row.totalPrepayment)}</td>
                            <td className="p-2.5 font-semibold">{formatINR(row.closingBalance)}</td>
                          </tr>
                        ))
                      : result.monthlySchedule.map((row) => (
                          <tr key={row.month} className="hover:bg-brand-50/40 dark:hover:bg-slate-800/40">
                            <td className="p-2.5 font-semibold">M{row.month}</td>
                            <td className="p-2.5">{formatINR(row.openingBalance)}</td>
                            <td className="p-2.5 text-emerald-700 dark:text-emerald-400">{formatINR(row.principalPaid)}</td>
                            <td className="p-2.5 text-brand-700 dark:text-orange-400">{formatINR(row.interestPaid)}</td>
                            <td className="p-2.5">{formatINR(row.prepaymentPaid)}</td>
                            <td className="p-2.5 font-semibold">{formatINR(row.closingBalance)}</td>
                          </tr>
                        ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      ) : (
        /* NO-COST EMI (INDIAN BANKS) */
        <>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left Inputs */}
            <div className="lg:col-span-7 min-w-0 bg-white dark:bg-surface-cardDark rounded-2xl border border-orange-200/80 dark:border-slate-700 p-5 sm:p-6 shadow-sm space-y-5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                  No-Cost EMI Details (Credit Card / Indian Banks)
                </h2>
                <button
                  type="button"
                  onClick={resetNoCostForm}
                  className="text-sm font-semibold text-brand-700 dark:text-orange-400 hover:underline"
                >
                  Reset Defaults
                </button>
              </div>

              {/* Product Price */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="nc-price" className="font-semibold text-slate-700 dark:text-slate-200">
                    Product Price (MRP / Cash Price)
                  </label>
                  <span className="font-bold tabular-nums text-brand-700 dark:text-orange-400">
                    {formatINR(noCostForm.productPrice)}
                  </span>
                </div>
                <input
                  id="nc-price"
                  type="number"
                  min={1000}
                  max={5000000}
                  step={1000}
                  value={noCostForm.productPrice}
                  onChange={(e) => updateNoCost('productPrice', Math.max(0, Number(e.target.value)))}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-brand-50/40 dark:bg-slate-900 px-3.5 py-2.5 tabular-nums font-semibold text-slate-900 dark:text-white focus:border-brand-600 outline-none"
                />
                <input
                  type="range"
                  aria-label="Product Price Slider"
                  min={5000}
                  max={500000}
                  step={5000}
                  value={Math.min(500000, noCostForm.productPrice)}
                  onChange={(e) => updateNoCost('productPrice', Number(e.target.value))}
                  className="ganaka-slider"
                />
              </div>

              {/* Bank Credit Card Interest Rate */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="nc-rate" className="font-semibold text-slate-700 dark:text-slate-200">
                    Bank Credit Card Interest Rate (% p.a.)
                  </label>
                  <span className="font-bold tabular-nums text-brand-700 dark:text-orange-400">
                    {formatPercent(noCostForm.bankAnnualRate)}
                  </span>
                </div>
                <input
                  id="nc-rate"
                  type="number"
                  min={0}
                  max={36}
                  step={0.25}
                  value={noCostForm.bankAnnualRate}
                  onChange={(e) => updateNoCost('bankAnnualRate', Math.max(0, Number(e.target.value)))}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-brand-50/40 dark:bg-slate-900 px-3.5 py-2.5 tabular-nums font-semibold text-slate-900 dark:text-white focus:border-brand-600 outline-none"
                />
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  Typical Indian bank credit card EMI rates: HDFC/ICICI/SBI/Axis ~15%–16% p.a.
                </p>
              </div>

              {/* Tenure Quick Buttons + Custom */}
              <div className="space-y-2">
                <label htmlFor="nc-tenure" className="block font-semibold text-slate-700 dark:text-slate-200">
                  EMI Tenure (Months)
                </label>
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                  {NO_COST_TENURES.map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => updateNoCost('tenureMonths', m)}
                      className={`py-2 rounded-xl border font-bold tabular-nums transition-colors ${
                        noCostForm.tenureMonths === m
                          ? 'bg-brand-600 text-white border-brand-600'
                          : 'bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 border-slate-300 dark:border-slate-600 hover:border-brand-500'
                      }`}
                    >
                      {m}M
                    </button>
                  ))}
                </div>
                <input
                  id="nc-tenure"
                  type="number"
                  min={1}
                  max={60}
                  value={noCostForm.tenureMonths}
                  onChange={(e) => updateNoCost('tenureMonths', Math.max(1, Math.round(Number(e.target.value))))}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-brand-50/40 dark:bg-slate-900 px-3.5 py-2 tabular-nums font-semibold"
                />
              </div>

              {/* Bank Processing Fee */}
              <div className="grid items-end grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-orange-100 dark:border-slate-700">
                <div>
                  <label htmlFor="nc-pf-type" className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                    Bank Processing Fee Type
                  </label>
                  <select
                    id="nc-pf-type"
                    value={noCostForm.processingFeeType}
                    onChange={(e) => updateNoCost('processingFeeType', e.target.value as 'flat' | 'percent')}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-brand-50/40 dark:bg-slate-900 px-3 py-2.5"
                  >
                    <option value="flat">Flat Fee (₹ — e.g. ₹199 / ₹299)</option>
                    <option value="percent">% of Discounted Loan</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="nc-pf-val" className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                    {noCostForm.processingFeeType === 'flat' ? 'Processing Fee (₹)' : 'Processing Fee (%)'}
                  </label>
                  <input
                    id="nc-pf-val"
                    type="number"
                    min={0}
                    step={noCostForm.processingFeeType === 'flat' ? 50 : 0.25}
                    value={noCostForm.processingFeeValue}
                    onChange={(e) => updateNoCost('processingFeeValue', Math.max(0, Number(e.target.value)))}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-brand-50/40 dark:bg-slate-900 px-3 py-2.5 tabular-nums font-semibold"
                  />
                </div>
              </div>
            </div>

            {/* Right Summary */}
            <div className="lg:col-span-5 min-w-0 space-y-5">
              <div className="bg-gradient-to-br from-brand-600 to-brand-700 text-white rounded-2xl p-6 shadow-md">
                <p className="text-sm font-medium text-orange-100">Monthly EMI (M1)</p>
                <p className="text-3xl sm:text-4xl font-extrabold tabular-nums mt-1">
                  {formatINR(noCostResult.firstMonthOutflow, 2)}
                </p>
                <p className="text-sm text-orange-100 mt-1 tabular-nums">
                  Last Month EMI (M{noCostForm.tenureMonths}):{' '}
                  <strong className="text-white">{formatINR(noCostResult.lastMonthOutflow, 2)}</strong>
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4 mt-4 pt-4 border-t border-white/20 tabular-nums">
                  <div>
                    <p className="text-sm text-orange-100">Extra Cost vs Cash</p>
                    <p className="text-lg font-bold">{formatINR(noCostResult.extraCostOverCashPrice, 2)}</p>
                  </div>
                  <div>
                    <p className="text-sm text-orange-100">Effective True APR</p>
                    <p className="text-lg font-bold">{formatPercent(noCostResult.effectiveAnnualCostApr)}</p>
                  </div>
                </div>
              </div>

              <div className="bg-white dark:bg-surface-cardDark rounded-2xl border border-orange-200/80 dark:border-slate-700 p-5 shadow-sm space-y-5 overflow-hidden">
                <SvgDonutChart
                  centerLabel="Actual Paid"
                  centerValue={formatINRCompact(noCostResult.totalActualAmountPaid)}
                  slices={[
                    { label: 'Discounted Principal', value: noCostResult.discountedPrincipal, color: '#EA580C' },
                    { label: 'Bank Interest (Offset)', value: noCostResult.totalInterestChargedByBank, color: '#FDBA74' },
                    {
                      label: '18% GST + Proc. Fee',
                      value: noCostResult.totalGstOnInterest + noCostResult.totalProcessingCharges,
                      color: '#64748B',
                    },
                  ]}
                />

                <div className="text-sm text-slate-600 dark:text-slate-400 space-y-1.5 pt-3 border-t border-orange-100 dark:border-slate-700 tabular-nums">
                  <div className="flex justify-between gap-2">
                    <span>Upfront Merchant Discount:</span>
                    <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                      -{formatINR(noCostResult.upfrontDiscount, 2)}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span>Loan Booked on Card:</span>
                    <span className="font-semibold">{formatINR(noCostResult.discountedPrincipal, 2)}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span>Bank Interest Charged:</span>
                    <span className="font-semibold">{formatINR(noCostResult.totalInterestChargedByBank, 2)}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span>18% GST on Monthly Interest:</span>
                    <span className="font-semibold text-brand-700 dark:text-orange-400">
                      {formatINR(noCostResult.totalGstOnInterest, 2)}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span>Processing Fee + 18% GST:</span>
                    <span className="font-semibold text-brand-700 dark:text-orange-400">
                      {formatINR(noCostResult.totalProcessingCharges, 2)}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2 pt-1.5 border-t border-orange-100 dark:border-slate-700 font-bold text-slate-900 dark:text-white">
                    <span>Total Paid:</span>
                    <span>{formatINR(noCostResult.totalActualAmountPaid, 2)}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Monthly No-Cost EMI Schedule */}
          <div className="bg-white dark:bg-surface-cardDark rounded-2xl border border-orange-200/80 dark:border-slate-700 p-5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setShowSchedule((s) => !s)}
                className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2"
              >
                <span>No-Cost EMI Monthly Statement ({noCostForm.tenureMonths} Months)</span>
                <span className="text-brand-600 dark:text-orange-400 text-sm">
                  {showSchedule ? '▲ Hide' : '▼ Show Table'}
                </span>
              </button>
              <button
                type="button"
                onClick={handleExportCsv}
                className="px-3.5 py-1.5 rounded-lg bg-slate-900 dark:bg-brand-600 text-white font-semibold hover:opacity-90"
              >
                Export CSV
              </button>
            </div>

            {showSchedule && (
              <div className="mt-4 overflow-x-auto max-h-[420px]">
                <table className="w-full text-left border-collapse tabular-nums">
                  <thead className="sticky top-0 bg-brand-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200">
                    <tr>
                      <th className="p-2.5 border-b border-orange-200 dark:border-slate-700">Month</th>
                      <th className="p-2.5 border-b border-orange-200 dark:border-slate-700">Principal</th>
                      <th className="p-2.5 border-b border-orange-200 dark:border-slate-700">Bank Interest</th>
                      <th className="p-2.5 border-b border-orange-200 dark:border-slate-700">18% GST</th>
                      <th className="p-2.5 border-b border-orange-200 dark:border-slate-700">Total Bill</th>
                      <th className="p-2.5 border-b border-orange-200 dark:border-slate-700">Closing Bal.</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {noCostResult.monthlySchedule.map((row) => (
                      <tr key={row.month} className="hover:bg-brand-50/40 dark:hover:bg-slate-800/40">
                        <td className="p-2.5 font-semibold">M{row.month}</td>
                        <td className="p-2.5">{formatINR(row.principalComponent, 2)}</td>
                        <td className="p-2.5">{formatINR(row.interestComponent, 2)}</td>
                        <td className="p-2.5 text-brand-700 dark:text-orange-400">{formatINR(row.gstOnInterest, 2)}</td>
                        <td className="p-2.5 font-bold">{formatINR(row.totalMonthlyOutflow, 2)}</td>
                        <td className="p-2.5">{formatINR(row.closingBalance, 2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </section>
  );
};
