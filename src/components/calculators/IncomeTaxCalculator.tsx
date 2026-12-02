import React, { useMemo, useState } from 'react';
import {
  calculateIncomeTaxFY2627,
  DTAA_COUNTRY_PRESETS,
  type AgeGroup,
  type IncomeTaxInput,
  type ResidentialTaxStatus,
  type SpecialRateIncomeInput,
} from '@/engines/incomeTax';
import { useLocalStore } from '@/hooks/useLocalStore';
import { formatINR, formatPercent } from '@/utils/formatters';

const DEFAULT_SPECIAL_INCOME: SpecialRateIncomeInput = {
  stcgEquity20: 0,
  ltcgEquity12_5: 0,
  ltcgOther12_5: 0,
  vdaCrypto30: 0,
  winnings30: 0,
};

const DEFAULT_TAX: IncomeTaxInput = {
  grossSalary: 1_800_000,
  otherIncome: 100_000,
  nroInterestIncome: 0,
  nreInterestIncome: 0,
  isSalaried: true,
  ageGroup: 'below_60',
  residentialStatus: 'resident',
  specialIncome: DEFAULT_SPECIAL_INCOME,
  dtaa: {
    enabled: false,
    countryCode: 'US',
    treatyInterestRate: 15,
  },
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

  const safeSpecial = form.specialIncome ?? DEFAULT_SPECIAL_INCOME;
  const safeDtaa = form.dtaa ?? { enabled: false, countryCode: 'US', treatyInterestRate: 15 };

  const result = useMemo(
    () =>
      calculateIncomeTaxFY2627({
        ...form,
        specialIncome: safeSpecial,
        dtaa: safeDtaa,
      }),
    [form, safeSpecial, safeDtaa]
  );

  const update = <K extends keyof IncomeTaxInput>(key: K, val: IncomeTaxInput[K]) => {
    setForm((prev) => ({ ...prev, [key]: val }));
  };

  const updateSpecial = <K extends keyof SpecialRateIncomeInput>(key: K, val: number) => {
    setForm((prev) => ({
      ...prev,
      specialIncome: {
        ...(prev.specialIncome ?? DEFAULT_SPECIAL_INCOME),
        [key]: Math.max(0, val),
      },
    }));
  };

  const updateDtaa = (patch: Partial<NonNullable<IncomeTaxInput['dtaa']>>) => {
    setForm((prev) => ({
      ...prev,
      dtaa: {
        ...(prev.dtaa ?? { enabled: false, countryCode: 'US', treatyInterestRate: 15 }),
        ...patch,
      },
    }));
  };

  const handleDtaaCountryChange = (code: string) => {
    const preset = DTAA_COUNTRY_PRESETS.find((c) => c.code === code) ?? DTAA_COUNTRY_PRESETS[0];
    updateDtaa({
      countryCode: preset.code,
      treatyInterestRate: preset.interestRate,
    });
  };

  const updateHra = <K extends keyof IncomeTaxInput['hra']>(key: K, val: IncomeTaxInput['hra'][K]) => {
    setForm((prev) => ({ ...prev, hra: { ...prev.hra, [key]: val } }));
  };

  const isNri = form.residentialStatus === 'nri';

  return (
    <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left: Inputs Column */}
      <div className="lg:col-span-6 min-w-0 bg-white dark:bg-surface-cardDark rounded-2xl border border-orange-200/80 dark:border-slate-700 p-5 sm:p-6 shadow-sm space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">Income &amp; Deductions</h2>
          <button
            type="button"
            onClick={resetForm}
            className="text-sm font-semibold text-brand-700 dark:text-orange-400 hover:underline"
          >
            Reset
          </button>
        </div>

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

        <div className="grid items-end grid-cols-1 sm:grid-cols-2 gap-4">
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
          <label className="flex items-center gap-2.5 sm:pt-6 cursor-pointer font-semibold">
            <input
              type="checkbox"
              checked={form.isSalaried}
              onChange={(e) => update('isSalaried', e.target.checked)}
              className="h-4 w-4 accent-brand-600 rounded"
            />
            <span>Salaried / Pensioner</span>
          </label>
        </div>

        {/* Normal Slab Income Fields */}
        <div className="grid items-end grid-cols-1 sm:grid-cols-2 gap-4">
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
            <label htmlFor="tax-other" className="block font-semibold mb-1">Other Slab Income (₹)</label>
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

        {/* NRI Specific Interest & DTAA Treaty Inputs */}
        {isNri && (
          <div className="space-y-4 p-4 rounded-xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-300/80 dark:border-amber-800">
            <div className="grid items-end grid-cols-1 sm:grid-cols-2 gap-4">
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
                  NRE / FCNR Interest (₹ — Exempt)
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

            <div className="pt-3 border-t border-amber-300/70 dark:border-amber-800 space-y-3">
              <label className="flex items-center gap-2.5 cursor-pointer font-bold text-amber-950 dark:text-amber-200">
                <input
                  type="checkbox"
                  checked={safeDtaa.enabled}
                  onChange={(e) => updateDtaa({ enabled: e.target.checked })}
                  className="h-4 w-4 accent-brand-600 rounded"
                />
                <span>Apply DTAA Treaty Rate on NRO Interest (with TRC &amp; Form 41)</span>
              </label>

              {safeDtaa.enabled && (
                <div className="grid items-end grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="dtaa-country" className="block font-semibold text-amber-950 dark:text-amber-200 mb-1">
                      Country of Residence
                    </label>
                    <select
                      id="dtaa-country"
                      value={safeDtaa.countryCode}
                      onChange={(e) => handleDtaaCountryChange(e.target.value)}
                      className="w-full rounded-lg border border-amber-300 dark:border-amber-700 bg-white dark:bg-slate-900 px-3 py-2"
                    >
                      {DTAA_COUNTRY_PRESETS.map((c) => (
                        <option key={c.code} value={c.code}>
                          {c.name} ({c.interestRate}%)
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="dtaa-rate" className="block font-semibold text-amber-950 dark:text-amber-200 mb-1">
                      DTAA Treaty Rate (% Flat)
                    </label>
                    <input
                      id="dtaa-rate"
                      type="number"
                      min={0}
                      max={30}
                      step={0.5}
                      value={safeDtaa.treatyInterestRate}
                      onChange={(e) =>
                        updateDtaa({
                          treatyInterestRate: Math.max(0, Math.min(30, Number(e.target.value))),
                        })
                      }
                      className="w-full rounded-lg border border-amber-300 dark:border-amber-700 bg-white dark:bg-slate-900 px-3 py-2 tabular-nums font-semibold"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Flat / Special-Rate Incomes */}
        <div className="pt-3 border-t border-orange-100 dark:border-slate-700 space-y-4">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Flat-Rate / Special-Rate Income (No Rebate)
            </h3>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Taxed at fixed statutory rates under both regimes. Equity/Property CG surcharge is capped at 15%.
            </p>
          </div>
          <div className="grid items-end grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="sp-stcg" className="block font-semibold mb-1">
                Equity STCG — 20% Flat (₹)
              </label>
              <input
                id="sp-stcg"
                type="number"
                min={0}
                step={10000}
                value={safeSpecial.stcgEquity20}
                onChange={(e) => updateSpecial('stcgEquity20', Number(e.target.value))}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-brand-50/40 dark:bg-slate-900 px-3 py-2 tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="sp-ltcg-eq" className="block font-semibold mb-1">
                Equity LTCG — 12.5% &gt; ₹1.25L (₹)
              </label>
              <input
                id="sp-ltcg-eq"
                type="number"
                min={0}
                step={10000}
                value={safeSpecial.ltcgEquity12_5}
                onChange={(e) => updateSpecial('ltcgEquity12_5', Number(e.target.value))}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-brand-50/40 dark:bg-slate-900 px-3 py-2 tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="sp-ltcg-other" className="block font-semibold mb-1">
                Property / Gold LTCG — 12.5% (₹)
              </label>
              <input
                id="sp-ltcg-other"
                type="number"
                min={0}
                step={25000}
                value={safeSpecial.ltcgOther12_5}
                onChange={(e) => updateSpecial('ltcgOther12_5', Number(e.target.value))}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-brand-50/40 dark:bg-slate-900 px-3 py-2 tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="sp-vda" className="block font-semibold mb-1">
                Crypto / VDA Gains — 30% Flat (₹)
              </label>
              <input
                id="sp-vda"
                type="number"
                min={0}
                step={10000}
                value={safeSpecial.vdaCrypto30}
                onChange={(e) => updateSpecial('vdaCrypto30', Number(e.target.value))}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-brand-50/40 dark:bg-slate-900 px-3 py-2 tabular-nums"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="sp-win" className="block font-semibold mb-1">
                Lottery / Online Gaming Winnings — 30% Flat (₹)
              </label>
              <input
                id="sp-win"
                type="number"
                min={0}
                step={10000}
                value={safeSpecial.winnings30}
                onChange={(e) => updateSpecial('winnings30', Number(e.target.value))}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-brand-50/40 dark:bg-slate-900 px-3 py-2 tabular-nums"
              />
            </div>
          </div>
        </div>

        {/* Old Regime Deductions */}
        <div className="pt-3 border-t border-orange-100 dark:border-slate-700 space-y-4">
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            Old Regime Deductions &amp; Exemptions
          </h3>
          <div className="grid items-end grid-cols-1 sm:grid-cols-2 gap-4">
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
                className="font-bold text-brand-700 dark:text-orange-400 text-sm text-left"
              >
                {showHra ? '▲ Hide HRA Exemption Calculator' : '▼ Expand HRA Exemption Calculator'} (Computed:{' '}
                {formatINR(result.hraExemptionComputed)})
              </button>

              {showHra && (
                <div className="mt-3 grid items-end grid-cols-1 sm:grid-cols-2 gap-3 p-4 rounded-xl bg-brand-50/60 dark:bg-slate-900 border border-orange-200/70 dark:border-slate-700">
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
                  <label className="flex items-center gap-2 sm:pt-6 cursor-pointer font-semibold">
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

      {/* Right: Result Summary Card + Side-by-Side Comparison */}
      <div className="lg:col-span-6 min-w-0 space-y-5">
        <div className="rounded-2xl bg-gradient-to-br from-brand-600 to-brand-700 text-white p-6 shadow-md">
          <span className="inline-block px-2.5 py-0.5 rounded-full text-sm font-bold bg-white/20 uppercase tracking-wide">
            FY 2026-27 • Income-tax Act, 2025
          </span>
          <h2 className="text-2xl sm:text-3xl font-extrabold mt-2 tabular-nums">
            {result.recommendedRegime === 'new'
              ? `New Tax Regime saves you ${formatINR(result.taxSavings)}`
              : result.recommendedRegime === 'old'
                ? `Old Tax Regime saves you ${formatINR(result.taxSavings)}`
                : 'Both Tax Regimes result in identical tax'}
          </h2>
          <p className="text-sm text-orange-100 mt-2">
            {isNri
              ? 'NRI Mode Active: Section 156 ₹12L rebate is disabled for Non-Residents.'
              : 'Resident Mode Active: ₹75,000 standard deduction & rebate up to ₹60,000 apply only to normal slab income (not flat-rate gains).'}
          </p>
        </div>

        <div className="bg-white dark:bg-surface-cardDark rounded-2xl border border-orange-200/80 dark:border-slate-700 p-5 shadow-sm overflow-x-auto">
          <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-4">
            Side-by-Side Comparison (FY 2026-27)
          </h3>
          <table className="w-full text-left border-collapse tabular-nums">
            <thead>
              <tr className="border-b border-orange-200 dark:border-slate-700">
                <th className="py-2.5 pr-2">Component</th>
                <th className="py-2.5 px-2 text-right text-brand-700 dark:text-orange-400 whitespace-nowrap">New Regime</th>
                <th className="py-2.5 pl-2 text-right text-slate-700 dark:text-slate-300 whitespace-nowrap">Old Regime</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              <tr>
                <td className="py-2.5 pr-2">Gross Total Income</td>
                <td className="py-2.5 px-2 text-right font-semibold whitespace-nowrap">{formatINR(result.newRegime.grossTotalIncome)}</td>
                <td className="py-2.5 pl-2 text-right font-semibold whitespace-nowrap">{formatINR(result.oldRegime.grossTotalIncome)}</td>
              </tr>
              <tr>
                <td className="py-2.5 pr-2">Total Deductions</td>
                <td className="py-2.5 px-2 text-right whitespace-nowrap">{formatINR(result.newRegime.totalDeductions)}</td>
                <td className="py-2.5 pl-2 text-right whitespace-nowrap">{formatINR(result.oldRegime.totalDeductions)}</td>
              </tr>
              <tr>
                <td className="py-2.5 pr-2 font-semibold">Taxable Income</td>
                <td className="py-2.5 px-2 text-right font-bold whitespace-nowrap">{formatINR(result.newRegime.taxableIncome)}</td>
                <td className="py-2.5 pl-2 text-right font-bold whitespace-nowrap">{formatINR(result.oldRegime.taxableIncome)}</td>
              </tr>
              <tr>
                <td className="py-2.5 pr-2">Normal Slab Tax</td>
                <td className="py-2.5 px-2 text-right whitespace-nowrap">{formatINR(result.newRegime.slabTax)}</td>
                <td className="py-2.5 pl-2 text-right whitespace-nowrap">{formatINR(result.oldRegime.slabTax)}</td>
              </tr>
              <tr>
                <td className="py-2.5 pr-2">Rebate + Marginal Relief</td>
                <td className="py-2.5 px-2 text-right text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                  -{formatINR(result.newRegime.rebateAmount + result.newRegime.rebateMarginalRelief)}
                </td>
                <td className="py-2.5 pl-2 text-right text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                  -{formatINR(result.oldRegime.rebateAmount)}
                </td>
              </tr>
              {result.specialTaxBreakdown.totalSpecialIncome > 0 && (
                <tr>
                  <td className="py-2.5 pr-2">Flat / Special-Rate Tax</td>
                  <td className="py-2.5 px-2 text-right font-semibold whitespace-nowrap">{formatINR(result.newRegime.specialRateTax)}</td>
                  <td className="py-2.5 pl-2 text-right font-semibold whitespace-nowrap">{formatINR(result.oldRegime.specialRateTax)}</td>
                </tr>
              )}
              {(result.newRegime.dtaaFlatNroTax > 0 || result.oldRegime.dtaaFlatNroTax > 0) && (
                <tr>
                  <td className="py-2.5 pr-2">DTAA Flat Tax (NRO Int.)</td>
                  <td className="py-2.5 px-2 text-right font-semibold text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                    {formatINR(result.newRegime.dtaaFlatNroTax)}
                  </td>
                  <td className="py-2.5 pl-2 text-right font-semibold text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                    {formatINR(result.oldRegime.dtaaFlatNroTax)}
                  </td>
                </tr>
              )}
              <tr>
                <td className="py-2.5 pr-2">Surcharge (after Relief)</td>
                <td className="py-2.5 px-2 text-right whitespace-nowrap">{formatINR(result.newRegime.surchargeFinal)}</td>
                <td className="py-2.5 pl-2 text-right whitespace-nowrap">{formatINR(result.oldRegime.surchargeFinal)}</td>
              </tr>
              <tr>
                <td className="py-2.5 pr-2">4% Health &amp; Edu Cess</td>
                <td className="py-2.5 px-2 text-right whitespace-nowrap">{formatINR(result.newRegime.healthAndEducationCess)}</td>
                <td className="py-2.5 pl-2 text-right whitespace-nowrap">{formatINR(result.oldRegime.healthAndEducationCess)}</td>
              </tr>
              <tr className="bg-brand-50/70 dark:bg-slate-800/80">
                <td className="py-3 pr-2 font-extrabold">Total Tax Payable</td>
                <td className="py-3 px-2 text-right font-extrabold text-brand-700 dark:text-orange-400 whitespace-nowrap">
                  {formatINR(result.newRegime.totalTaxPayable)}
                </td>
                <td className="py-3 pl-2 text-right font-extrabold text-slate-900 dark:text-white whitespace-nowrap">
                  {formatINR(result.oldRegime.totalTaxPayable)}
                </td>
              </tr>
              <tr>
                <td className="py-2 pr-2 text-sm text-slate-500">Effective Tax Rate</td>
                <td className="py-2 px-2 text-right text-sm font-semibold whitespace-nowrap">{formatPercent(result.newRegime.effectiveTaxRate)}</td>
                <td className="py-2 pl-2 text-right text-sm font-semibold whitespace-nowrap">{formatPercent(result.oldRegime.effectiveTaxRate)}</td>
              </tr>
            </tbody>
          </table>
        </div>

        {isNri && (
          <div className="bg-amber-50 dark:bg-amber-950/40 rounded-2xl border border-amber-300 dark:border-amber-800 p-5 space-y-2.5">
            <h3 className="text-base font-bold text-amber-950 dark:text-amber-200">
              NRI TDS &amp; DTAA Summary
            </h3>
            <div className="text-sm space-y-1.5 tabular-nums text-amber-900 dark:text-amber-100">
              <p>
                <strong>Standard NRO TDS (30% + Surcharge + 4% Cess):</strong>{' '}
                {formatINR(result.nriSummary.nroTdsWithSurchargeAndCess)}
              </p>
              {result.nriSummary.dtaaEnabled && (
                <>
                  <p>
                    <strong>DTAA NRO TDS ({result.nriSummary.dtaaRatePercent}% flat, no cess):</strong>{' '}
                    {formatINR(result.nriSummary.nroTdsWithDtaa)}
                  </p>
                  <p className="font-bold text-emerald-800 dark:text-emerald-300">
                    DTAA TDS Saved: {formatINR(result.nriSummary.nroTdsSavedByDtaa)}
                    {result.newRegime.dtaaTaxSaved > 0 &&
                      ` • Final ITR Tax Saved (New): ${formatINR(result.newRegime.dtaaTaxSaved)}`}
                  </p>
                </>
              )}
              <p>
                <strong>Tax-Exempt NRE / FCNR Interest:</strong>{' '}
                {formatINR(result.nriSummary.nreInterestExempt)} (0% tax)
              </p>
            </div>
            <p className="text-sm text-amber-800 dark:text-amber-300">
              {result.nriSummary.dtaaNote}
            </p>
          </div>
        )}
      </div>
    </section>
  );
};
