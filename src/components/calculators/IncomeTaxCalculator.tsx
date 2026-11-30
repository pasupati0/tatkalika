import React, { useMemo, useState } from 'react';
import {
  calculateIncomeTaxFY2627,
  type AgeGroup,
  type IncomeTaxInput,
  type ResidentialTaxStatus,
} from '@/engines/incomeTax';
import { useLocalStore } from '@/hooks/useLocalStore';
import { formatINR, formatPercent } from '@/utils/formatters';

const DEFAULT_TAX: IncomeTaxInput = {
  grossSalary: 1_800_000,
  otherIncome: 100_000,
  nroInterestIncome: 0,
  nreInterestIncome: 0,
  isSalaried: true,
  ageGroup: 'below_60',
  residentialStatus: 'resident',
  deduction80C: 150_000,
  deduction80D: 25_000,
  deduction80CCD1B: 50_000,
  homeLoanInterest24b: 0,
  otherOldDeductions: 0,
  hra: {
    basicPlusDa: 720_000,
    hraReceived: 288_000,
    annualRentPaid: 240_000,
    isMetroCity: true,
  },
};

export const IncomeTaxCalculator: React.FC = () => {
  const [form, setForm, resetForm] = useLocalStore<IncomeTaxInput>('income_tax_fy2627', DEFAULT_TAX);
  const [showHra, setShowHra] = useState(false);

  const result = useMemo(() => calculateIncomeTaxFY2627(form), [form]);

  const update = <K extends keyof IncomeTaxInput>(key: K, val: IncomeTaxInput[K]) => {
    setForm((prev) => ({ ...prev, [key]: val }));
  };

  const updateHra = <K extends keyof IncomeTaxInput['hra']>(key: K, val: IncomeTaxInput['hra'][K]) => {
    setForm((prev) => ({ ...prev, hra: { ...prev.hra, [key]: val } }));
  };

  const isNri = form.residentialStatus === 'nri';

  return (
    <section className="space-y-6">
      {/* Recommendation Banner */}
      <div className="rounded-2xl bg-gradient-to-r from-brand-600 to-brand-700 text-white p-5 sm:p-6 shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="inline-block px-2.5 py-0.5 rounded-full text-xs font-bold bg-white/20 uppercase tracking-wide">
            FY 2026-27 • Income-tax Act, 2025
          </span>
          <h2 className="text-xl sm:text-2xl font-extrabold mt-1">
            {result.recommendedRegime === 'new'
              ? `New Tax Regime saves you ${formatINR(result.taxSavings)}`
              : result.recommendedRegime === 'old'
                ? `Old Tax Regime saves you ${formatINR(result.taxSavings)}`
                : 'Both Tax Regimes result in identical tax'}
          </h2>
          <p className="text-sm text-orange-100 mt-1">
            {isNri
              ? 'NRI Mode Active: Section 157 ₹12L rebate is disabled for Non-Residents.'
              : 'Resident Mode Active: Includes ₹75,000 salaried standard deduction & Section 157 rebate up to ₹60,000 (≤ ₹12L taxable income).'}
          </p>
        </div>
        <button
          type="button"
          onClick={resetForm}
          className="shrink-0 px-4 py-2 rounded-xl bg-white/15 hover:bg-white/25 font-semibold text-sm border border-white/25"
        >
          Reset Inputs
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Inputs Column */}
        <div className="lg:col-span-6 bg-white dark:bg-surface-cardDark rounded-2xl border border-orange-200/80 dark:border-slate-700 p-5 sm:p-6 shadow-sm space-y-5">
          {/* Resident vs NRI Toggle */}
          <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-brand-50 dark:bg-slate-900 border border-orange-200/70 dark:border-slate-700">
            {(['resident', 'nri'] as ResidentialTaxStatus[]).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => update('residentialStatus', st)}
                className={`py-2 px-3 rounded-lg font-bold transition-colors ${
                  form.residentialStatus === st
                    ? 'bg-brand-600 text-white'
                    : 'text-slate-700 dark:text-slate-300 hover:bg-orange-100 dark:hover:bg-slate-800'
                }`}
              >
                {st === 'resident' ? 'Resident Indian' : 'Non-Resident (NRI)'}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="tax-age" className="block font-semibold mb-1">Age Category</label>
              <select
                id="tax-age"
                value={form.ageGroup}
                disabled={isNri}
                onChange={(e) => update('ageGroup', e.target.value as AgeGroup)}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-brand-50/40 dark:bg-slate-900 px-3 py-2.5 disabled:opacity-60"
              >
                <option value="below_60">Below 60 Years</option>
                <option value="senior_60_80">Senior Citizen (60–80)</option>
                <option value="super_senior_80_plus">Super Senior (80+)</option>
              </select>
            </div>
            <label className="flex items-center gap-2.5 pt-6 cursor-pointer font-semibold">
              <input
                type="checkbox"
                checked={form.isSalaried}
                onChange={(e) => update('isSalaried', e.target.checked)}
                className="h-4 w-4 accent-brand-600 rounded"
              />
              <span>Salaried / Pensioner</span>
            </label>
          </div>

          {/* Income Fields */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="tax-sal" className="block font-semibold mb-1">Gross Annual Salary (₹)</label>
              <input
                id="tax-sal"
                type="number"
                min={0}
                step={25000}
                value={form.grossSalary}
                onChange={(e) => update('grossSalary', Math.max(0, Number(e.target.value)))}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-brand-50/40 dark:bg-slate-900 px-3 py-2.5 tabular-nums font-semibold"
              />
            </div>
            <div>
              <label htmlFor="tax-other" className="block font-semibold mb-1">Other Taxable Income (₹)</label>
              <input
                id="tax-other"
                type="number"
                min={0}
                step={10000}
                value={form.otherIncome}
                onChange={(e) => update('otherIncome', Math.max(0, Number(e.target.value)))}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-brand-50/40 dark:bg-slate-900 px-3 py-2.5 tabular-nums font-semibold"
              />
            </div>
          </div>

          {/* NRI Specific Interest Inputs */}
          {isNri && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-300/80 dark:border-amber-800">
              <div>
                <label htmlFor="tax-nro" className="block font-semibold text-amber-950 dark:text-amber-200 mb-1">
                  NRO Account Interest (₹ — Taxable)
                </label>
                <input
                  id="tax-nro"
                  type="number"
                  min={0}
                  step={10000}
                  value={form.nroInterestIncome}
                  onChange={(e) => update('nroInterestIncome', Math.max(0, Number(e.target.value)))}
                  className="w-full rounded-lg border border-amber-300 dark:border-amber-700 bg-white dark:bg-slate-900 px-3 py-2 tabular-nums font-semibold"
                />
              </div>
              <div>
                <label htmlFor="tax-nre" className="block font-semibold text-amber-950 dark:text-amber-200 mb-1">
                  NRE / FCNR Interest (₹ — Tax-Exempt)
                </label>
                <input
                  id="tax-nre"
                  type="number"
                  min={0}
                  step={10000}
                  value={form.nreInterestIncome}
                  onChange={(e) => update('nreInterestIncome', Math.max(0, Number(e.target.value)))}
                  className="w-full rounded-lg border border-amber-300 dark:border-amber-700 bg-white dark:bg-slate-900 px-3 py-2 tabular-nums font-semibold"
                />
              </div>
            </div>
          )}

          {/* Old Regime Deductions */}
          <div className="pt-3 border-t border-orange-100 dark:border-slate-700 space-y-4">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Old Regime Deductions &amp; Exemptions
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="tax-80c" className="block font-semibold mb-1">Section 80C (Max ₹1.5L)</label>
                <input
                  id="tax-80c"
                  type="number"
                  min={0}
                  max={150000}
                  step={10000}
                  value={form.deduction80C}
                  onChange={(e) => update('deduction80C', Math.max(0, Number(e.target.value)))}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-brand-50/40 dark:bg-slate-900 px-3 py-2 tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="tax-80d" className="block font-semibold mb-1">Section 80D (Health Ins.)</label>
                <input
                  id="tax-80d"
                  type="number"
                  min={0}
                  max={100000}
                  step={5000}
                  value={form.deduction80D}
                  onChange={(e) => update('deduction80D', Math.max(0, Number(e.target.value)))}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-brand-50/40 dark:bg-slate-900 px-3 py-2 tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="tax-nps" className="block font-semibold mb-1">80CCD(1B) NPS (Max ₹50k)</label>
                <input
                  id="tax-nps"
                  type="number"
                  min={0}
                  max={50000}
                  step={5000}
                  value={form.deduction80CCD1B}
                  onChange={(e) => update('deduction80CCD1B', Math.max(0, Number(e.target.value)))}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-brand-50/40 dark:bg-slate-900 px-3 py-2 tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="tax-24b" className="block font-semibold mb-1">Sec 24(b) Home Loan Int.</label>
                <input
                  id="tax-24b"
                  type="number"
                  min={0}
                  max={200000}
                  step={10000}
                  value={form.homeLoanInterest24b}
                  onChange={(e) => update('homeLoanInterest24b', Math.max(0, Number(e.target.value)))}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-brand-50/40 dark:bg-slate-900 px-3 py-2 tabular-nums"
                />
              </div>
            </div>

            {form.isSalaried && (
              <div>
                <button
                  type="button"
                  onClick={() => setShowHra((v) => !v)}
                  className="font-bold text-brand-700 dark:text-orange-400 text-sm"
                >
                  {showHra ? '▲ Hide HRA Exemption Calculator' : '▼ Expand HRA Exemption Calculator'} (Computed:{' '}
                  {formatINR(result.hraExemptionComputed)})
                </button>

                {showHra && (
                  <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 rounded-xl bg-brand-50/60 dark:bg-slate-900 border border-orange-200/70 dark:border-slate-700">
                    <div>
                      <label htmlFor="hra-basic" className="block text-sm font-semibold mb-1">Basic + DA (Annual ₹)</label>
                      <input
                        id="hra-basic"
                        type="number"
                        min={0}
                        value={form.hra.basicPlusDa}
                        onChange={(e) => updateHra('basicPlusDa', Math.max(0, Number(e.target.value)))}
                        className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-3 py-2 tabular-nums"
                      />
                    </div>
                    <div>
                      <label htmlFor="hra-rec" className="block text-sm font-semibold mb-1">HRA Received (Annual ₹)</label>
                      <input
                        id="hra-rec"
                        type="number"
                        min={0}
                        value={form.hra.hraReceived}
                        onChange={(e) => updateHra('hraReceived', Math.max(0, Number(e.target.value)))}
                        className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-3 py-2 tabular-nums"
                      />
                    </div>
                    <div>
                      <label htmlFor="hra-rent" className="block text-sm font-semibold mb-1">Annual Rent Paid (₹)</label>
                      <input
                        id="hra-rent"
                        type="number"
                        min={0}
                        value={form.hra.annualRentPaid}
                        onChange={(e) => updateHra('annualRentPaid', Math.max(0, Number(e.target.value)))}
                        className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-3 py-2 tabular-nums"
                      />
                    </div>
                    <label className="flex items-center gap-2 pt-6 cursor-pointer font-semibold">
                      <input
                        type="checkbox"
                        checked={form.hra.isMetroCity}
                        onChange={(e) => updateHra('isMetroCity', e.target.checked)}
                        className="h-4 w-4 accent-brand-600"
                      />
                      <span>Metro City (50% Rule)</span>
                    </label>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Side-by-Side Comparison Column */}
        <div className="lg:col-span-6 space-y-5">
          <div className="bg-white dark:bg-surface-cardDark rounded-2xl border border-orange-200/80 dark:border-slate-700 p-5 shadow-sm overflow-x-auto">
            <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-4">
              Side-by-Side Comparison (FY 2026-27)
            </h3>
            <table className="w-full text-left border-collapse tabular-nums">
              <thead>
                <tr className="border-b border-orange-200 dark:border-slate-700">
                  <th className="py-2.5 pr-3">Component</th>
                  <th className="py-2.5 px-3 text-brand-700 dark:text-orange-400">New Regime</th>
                  <th className="py-2.5 pl-3 text-slate-700 dark:text-slate-300">Old Regime</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                <tr>
                  <td className="py-2.5 pr-3">Gross Total Income</td>
                  <td className="py-2.5 px-3 font-semibold">{formatINR(result.newRegime.grossTotalIncome)}</td>
                  <td className="py-2.5 pl-3 font-semibold">{formatINR(result.oldRegime.grossTotalIncome)}</td>
                </tr>
                <tr>
                  <td className="py-2.5 pr-3">Total Deductions</td>
                  <td className="py-2.5 px-3">{formatINR(result.newRegime.totalDeductions)}</td>
                  <td className="py-2.5 pl-3">{formatINR(result.oldRegime.totalDeductions)}</td>
                </tr>
                <tr>
                  <td className="py-2.5 pr-3 font-semibold">Taxable Income</td>
                  <td className="py-2.5 px-3 font-bold">{formatINR(result.newRegime.taxableIncome)}</td>
                  <td className="py-2.5 pl-3 font-bold">{formatINR(result.oldRegime.taxableIncome)}</td>
                </tr>
                <tr>
                  <td className="py-2.5 pr-3">Slab Tax</td>
                  <td className="py-2.5 px-3">{formatINR(result.newRegime.slabTax)}</td>
                  <td className="py-2.5 pl-3">{formatINR(result.oldRegime.slabTax)}</td>
                </tr>
                <tr>
                  <td className="py-2.5 pr-3">Rebate + Marginal Relief</td>
                  <td className="py-2.5 px-3 text-emerald-700 dark:text-emerald-400">
                    -{formatINR(result.newRegime.rebateAmount + result.newRegime.rebateMarginalRelief)}
                  </td>
                  <td className="py-2.5 pl-3 text-emerald-700 dark:text-emerald-400">
                    -{formatINR(result.oldRegime.rebateAmount)}
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 pr-3">Surcharge (after Relief)</td>
                  <td className="py-2.5 px-3">{formatINR(result.newRegime.surchargeFinal)}</td>
                  <td className="py-2.5 pl-3">{formatINR(result.oldRegime.surchargeFinal)}</td>
                </tr>
                <tr>
                  <td className="py-2.5 pr-3">4% Health &amp; Edu Cess</td>
                  <td className="py-2.5 px-3">{formatINR(result.newRegime.healthAndEducationCess)}</td>
                  <td className="py-2.5 pl-3">{formatINR(result.oldRegime.healthAndEducationCess)}</td>
                </tr>
                <tr className="bg-brand-50/70 dark:bg-slate-800/80">
                  <td className="py-3 pr-3 font-extrabold">Total Tax Payable</td>
                  <td className="py-3 px-3 font-extrabold text-brand-700 dark:text-orange-400">
                    {formatINR(result.newRegime.totalTaxPayable)}
                  </td>
                  <td className="py-3 pl-3 font-extrabold text-slate-900 dark:text-white">
                    {formatINR(result.oldRegime.totalTaxPayable)}
                  </td>
                </tr>
                <tr>
                  <td className="py-2 pr-3 text-xs text-slate-500">Effective Tax Rate</td>
                  <td className="py-2 px-3 text-xs font-semibold">{formatPercent(result.newRegime.effectiveTaxRate)}</td>
                  <td className="py-2 pl-3 text-xs font-semibold">{formatPercent(result.oldRegime.effectiveTaxRate)}</td>
                </tr>
              </tbody>
            </table>
          </div>

          {isNri && (
            <div className="bg-amber-50 dark:bg-amber-950/40 rounded-2xl border border-amber-300 dark:border-amber-800 p-5 space-y-2.5">
              <h3 className="text-base font-bold text-amber-950 dark:text-amber-200">
                NRI TDS &amp; DTAA Compliance Summary
              </h3>
              <div className="text-sm space-y-1 tabular-nums text-amber-900 dark:text-amber-100">
                <p>
                  <strong>NRO Interest TDS (30% + Surcharge + 4% Cess):</strong>{' '}
                  {formatINR(result.nriSummary.nroTdsWithSurchargeAndCess)}
                </p>
                <p>
                  <strong>Tax-Exempt NRE / FCNR Interest:</strong>{' '}
                  {formatINR(result.nriSummary.nreInterestExempt)} (0% tax)
                </p>
              </div>
              <p className="text-xs text-amber-800 dark:text-amber-300">
                {result.nriSummary.dtaaNote}
              </p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
