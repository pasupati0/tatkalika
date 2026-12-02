import React, { useMemo, useState } from 'react';
import {
  evaluateNriResidentialStatus,
  type IndiaTrip,
  type NriCategory,
  type NriInputMode,
  type NriTrackerInput,
} from '@/engines/nriTracker';
import { useLocalStore } from '@/hooks/useLocalStore';
import { formatDateIN } from '@/utils/formatters';

const DEFAULT_NRI_STATE: NriTrackerInput = {
  targetFyStartYear: 2026,
  inputMode: 'travel_log',
  manualDays: {
    currentFyDays: 0,
    prev4FyDays: 0,
    prev7FyDays: 0,
  },
  category: 'indian_citizen_or_pio_visiting',
  indianIncomeExceeds15L: false,
  isIndianCitizen: true,
  notLiableToTaxAbroad: false,
  residentYearsInPreceding10FYs: 0,
  trips: [],
};

export const NriTrackerCalculator: React.FC = () => {
  const [form, setForm, resetForm] = useLocalStore<NriTrackerInput>(
    'nri_tracker_state_v2',
    DEFAULT_NRI_STATE
  );
  const [arrival, setArrival] = useState('2026-08-01');
  const [departure, setDeparture] = useState('2026-08-15');
  const [note, setNote] = useState('');

  const activeMode: NriInputMode = form.inputMode ?? 'travel_log';
  const safeManual = form.manualDays ?? { currentFyDays: 0, prev4FyDays: 0, prev7FyDays: 0 };

  const result = useMemo(
    () =>
      evaluateNriResidentialStatus({
        ...form,
        inputMode: activeMode,
        manualDays: safeManual,
      }),
    [form, activeMode, safeManual]
  );

  const update = <K extends keyof NriTrackerInput>(key: K, val: NriTrackerInput[K]) => {
    setForm((prev) => ({ ...prev, [key]: val }));
  };

  const updateManualDays = (patch: Partial<NonNullable<NriTrackerInput['manualDays']>>) => {
    setForm((prev) => ({
      ...prev,
      manualDays: {
        ...(prev.manualDays ?? { currentFyDays: 0, prev4FyDays: 0, prev7FyDays: 0 }),
        ...patch,
      },
    }));
  };

  const handleAddTrip = (e: React.FormEvent) => {
    e.preventDefault();
    if (!arrival || !departure || departure < arrival) return;
    const newTrip: IndiaTrip = {
      id: `trip-${Date.now()}`,
      arrivalDate: arrival,
      departureDate: departure,
      note: note.trim() || 'India Visit',
    };
    update('trips', [...form.trips, newTrip]);
    setNote('');
  };

  const handleRemoveTrip = (id: string) => {
    update(
      'trips',
      form.trips.filter((t) => t.id !== id)
    );
  };

  const statusColor =
    result.status === 'NRI'
      ? 'from-emerald-600 to-emerald-700'
      : result.status === 'RNOR'
        ? 'from-amber-600 to-amber-700'
        : 'from-brand-600 to-brand-700';

  return (
    <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left: Profile + Mode Switcher (Travel Log vs Manual Days) */}
      <div className="lg:col-span-7 min-w-0 space-y-6">
        <div className="bg-white dark:bg-surface-cardDark rounded-2xl border border-orange-200/80 dark:border-slate-700 p-5 sm:p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">Taxpayer Profile</h2>
            <button
              type="button"
              onClick={resetForm}
              className="text-sm font-semibold text-brand-700 dark:text-orange-400 hover:underline"
            >
              Reset
            </button>
          </div>

          <div className="grid items-end grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="nri-fy" className="block font-semibold mb-1">Target Financial Year</label>
              <select
                id="nri-fy"
                value={form.targetFyStartYear}
                onChange={(e) => update('targetFyStartYear', Number(e.target.value))}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-brand-50/40 dark:bg-slate-900 px-3 py-2.5"
              >
                <option value={2026}>FY 2026-27 (Apr 2026 – Mar 2027)</option>
                <option value={2025}>FY 2025-26 (Apr 2025 – Mar 2026)</option>
                <option value={2024}>FY 2024-25 (Apr 2024 – Mar 2025)</option>
              </select>
            </div>
            <div>
              <label htmlFor="nri-cat" className="block font-semibold mb-1">Category</label>
              <select
                id="nri-cat"
                value={form.category}
                onChange={(e) => update('category', e.target.value as NriCategory)}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-brand-50/40 dark:bg-slate-900 px-3 py-2.5"
              >
                <option value="indian_citizen_or_pio_visiting">Indian Citizen / PIO Visiting India</option>
                <option value="indian_citizen_leaving_employment">Indian Citizen Leaving for Employment</option>
                <option value="general">Foreign Citizen / General Rule (60-Day Test)</option>
              </select>
            </div>
          </div>

          <div className="grid items-end grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="nri-res10" className="block font-semibold mb-1">
                Resident Years in Preceding 10 FYs (0–10)
              </label>
              <input
                id="nri-res10"
                type="number"
                min={0}
                max={10}
                value={form.residentYearsInPreceding10FYs}
                onChange={(e) =>
                  update('residentYearsInPreceding10FYs', Math.max(0, Math.min(10, Number(e.target.value))))
                }
                className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-brand-50/40 dark:bg-slate-900 px-3 py-2 tabular-nums font-semibold"
              />
            </div>
          </div>

          <div className="space-y-2.5 pt-2 border-t border-orange-100 dark:border-slate-700">
            <label className="flex items-center gap-2.5 cursor-pointer font-semibold">
              <input
                type="checkbox"
                checked={form.indianIncomeExceeds15L}
                onChange={(e) => update('indianIncomeExceeds15L', e.target.checked)}
                className="h-4 w-4 accent-brand-600"
              />
              <span>Total Indian-source income exceeds ₹15,00,000 (triggers 120-day rule)</span>
            </label>

            <label className="flex items-center gap-2.5 cursor-pointer font-semibold">
              <input
                type="checkbox"
                checked={form.isIndianCitizen}
                onChange={(e) => update('isIndianCitizen', e.target.checked)}
                className="h-4 w-4 accent-brand-600"
              />
              <span>I am an Indian Citizen</span>
            </label>

            <label className="flex items-center gap-2.5 cursor-pointer font-semibold">
              <input
                type="checkbox"
                checked={form.notLiableToTaxAbroad}
                onChange={(e) => update('notLiableToTaxAbroad', e.target.checked)}
                className="h-4 w-4 accent-brand-600"
              />
              <span>Not liable to tax in any other country (Section 6(7) Deemed Residency check)</span>
            </label>
          </div>
        </div>

        {/* Mode Switcher: Log Travel Dates vs Enter Days Manually */}
        <div className="bg-white dark:bg-surface-cardDark rounded-2xl border border-orange-200/80 dark:border-slate-700 p-5 sm:p-6 shadow-sm space-y-5">
          <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-brand-50 dark:bg-slate-900 border border-orange-200/70 dark:border-slate-700">
            <button
              type="button"
              onClick={() => update('inputMode', 'travel_log')}
              className={`py-2.5 px-3 rounded-lg font-bold transition-colors ${
                activeMode === 'travel_log'
                  ? 'bg-brand-600 text-white shadow-sm'
                  : 'text-slate-700 dark:text-slate-300 hover:bg-orange-100 dark:hover:bg-slate-800'
              }`}
            >
              Log Travel Dates
            </button>
            <button
              type="button"
              onClick={() => update('inputMode', 'manual_days')}
              className={`py-2.5 px-3 rounded-lg font-bold transition-colors ${
                activeMode === 'manual_days'
                  ? 'bg-brand-600 text-white shadow-sm'
                  : 'text-slate-700 dark:text-slate-300 hover:bg-orange-100 dark:hover:bg-slate-800'
              }`}
            >
              Enter Days Manually
            </button>
          </div>

          {activeMode === 'travel_log' ? (
            <form onSubmit={handleAddTrip} className="space-y-4">
              <div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">India Travel Log</h3>
                <p className="text-sm text-slate-600 dark:text-slate-400">
                  Per CBDT rules, <strong>both</strong> arrival and departure days are counted as days spent in India.
                </p>
              </div>

              <div className="grid items-end grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label htmlFor="trip-arr" className="block text-sm font-semibold mb-1">Arrival Date</label>
                  <input
                    id="trip-arr"
                    type="date"
                    required
                    value={arrival}
                    onChange={(e) => setArrival(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-brand-50/40 dark:bg-slate-900 px-3 py-2"
                  />
                </div>
                <div>
                  <label htmlFor="trip-dep" className="block text-sm font-semibold mb-1">Departure Date</label>
                  <input
                    id="trip-dep"
                    type="date"
                    required
                    min={arrival}
                    value={departure}
                    onChange={(e) => setDeparture(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-brand-50/40 dark:bg-slate-900 px-3 py-2"
                  />
                </div>
                <div>
                  <label htmlFor="trip-note" className="block text-sm font-semibold mb-1">Trip Label</label>
                  <input
                    id="trip-note"
                    type="text"
                    placeholder="e.g., Diwali visit"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-brand-50/40 dark:bg-slate-900 px-3 py-2"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold shadow-sm transition-colors"
              >
                + Add India Visit
              </button>

              <div className="divide-y divide-slate-100 dark:divide-slate-800 pt-2">
                {form.trips.length === 0 ? (
                  <p className="text-sm text-slate-500 py-3">
                    No India visits logged yet. Add your arrival and departure dates above or switch to Enter Days Manually.
                  </p>
                ) : (
                  form.trips.map((t) => (
                    <div key={t.id} className="py-2.5 flex items-center justify-between gap-3">
                      <div>
                        <p className="font-semibold text-slate-900 dark:text-white tabular-nums">
                          {formatDateIN(t.arrivalDate)} → {formatDateIN(t.departureDate)}
                        </p>
                        <p className="text-sm text-slate-500 dark:text-slate-400">{t.note}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveTrip(t.id)}
                        className="px-3 py-1 rounded-lg text-sm font-bold bg-red-50 text-red-700 hover:bg-red-100 dark:bg-red-950/50 dark:text-red-300"
                      >
                        Remove
                      </button>
                    </div>
                  ))
                )}
              </div>
            </form>
          ) : (
            <div className="space-y-4">
              <div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">Enter Days in India Manually</h3>
                <p className="text-sm text-slate-600 dark:text-slate-400">
                  Enter your total days stayed in India directly if you already know your counts from passport stamps.
                </p>
              </div>
              <div className="grid items-end grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label htmlFor="man-curr" className="block font-semibold mb-1">
                    {result.targetFyLabel} Days (0–366)
                  </label>
                  <input
                    id="man-curr"
                    type="number"
                    min={0}
                    max={366}
                    value={safeManual.currentFyDays}
                    onChange={(e) =>
                      updateManualDays({ currentFyDays: Math.max(0, Math.min(366, Number(e.target.value))) })
                    }
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-brand-50/40 dark:bg-slate-900 px-3 py-2.5 tabular-nums font-semibold"
                  />
                </div>
                <div>
                  <label htmlFor="man-4fy" className="block font-semibold mb-1">
                    Prior 4 FYs Total Days
                  </label>
                  <input
                    id="man-4fy"
                    type="number"
                    min={0}
                    max={1461}
                    value={safeManual.prev4FyDays}
                    onChange={(e) =>
                      updateManualDays({ prev4FyDays: Math.max(0, Math.min(1461, Number(e.target.value))) })
                    }
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-brand-50/40 dark:bg-slate-900 px-3 py-2.5 tabular-nums font-semibold"
                  />
                </div>
                <div>
                  <label htmlFor="man-7fy" className="block font-semibold mb-1">
                    Prior 7 FYs Total Days
                  </label>
                  <input
                    id="man-7fy"
                    type="number"
                    min={0}
                    max={2557}
                    value={safeManual.prev7FyDays}
                    onChange={(e) =>
                      updateManualDays({ prev7FyDays: Math.max(0, Math.min(2557, Number(e.target.value))) })
                    }
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-brand-50/40 dark:bg-slate-900 px-3 py-2.5 tabular-nums font-semibold"
                  />
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Right: Live Status Card + Rolling FY Tests */}
      <div className="lg:col-span-5 min-w-0 space-y-5">
        <div className={`rounded-2xl bg-gradient-to-br ${statusColor} text-white p-6 shadow-md space-y-4`}>
          <div>
            <span className="inline-block px-2.5 py-0.5 rounded-full text-sm font-bold bg-white/20 uppercase">
              {result.targetFyLabel} • Section 6
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold mt-2">{result.statusFullName}</h2>
            <p className="text-sm text-white/90 mt-1.5">{result.reason}</p>
          </div>

          <div className="bg-white/15 rounded-xl p-4 text-center border border-white/20">
            <p className="text-sm font-semibold uppercase tracking-wide text-white/90">
              Safe Days Remaining in India
            </p>
            <p className="text-4xl font-extrabold tabular-nums mt-1">{result.safeDaysRemaining}</p>
            <p className="text-sm text-white/85 mt-1 tabular-nums">
              {result.currentFyDays} stayed / {result.applicableThresholdDays}-day trigger
            </p>
          </div>
        </div>

        <div className="bg-white dark:bg-surface-cardDark rounded-2xl border border-orange-200/80 dark:border-slate-700 p-5 shadow-sm space-y-4">
          <h3 className="text-lg font-bold text-slate-900 dark:text-white">Rolling FY Day Tests</h3>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-center tabular-nums">
            <div className="p-3 rounded-xl bg-brand-50 dark:bg-slate-900 border border-orange-200/70 dark:border-slate-700">
              <p className="text-sm text-slate-600 dark:text-slate-400">Target FY</p>
              <p className="text-xl font-extrabold text-brand-700 dark:text-orange-400">{result.currentFyDays}d</p>
            </div>
            <div className="p-3 rounded-xl bg-brand-50 dark:bg-slate-900 border border-orange-200/70 dark:border-slate-700">
              <p className="text-sm text-slate-600 dark:text-slate-400">Prior 4 FYs</p>
              <p className="text-xl font-extrabold text-slate-900 dark:text-white">{result.prev4FyDays}d</p>
              <p className="text-sm text-slate-500">Test: 365d</p>
            </div>
            <div className="p-3 rounded-xl bg-brand-50 dark:bg-slate-900 border border-orange-200/70 dark:border-slate-700">
              <p className="text-sm text-slate-600 dark:text-slate-400">Prior 7 FYs</p>
              <p className="text-xl font-extrabold text-slate-900 dark:text-white">{result.prev7FyDays}d</p>
              <p className="text-sm text-slate-500">Test: 729d</p>
            </div>
          </div>

          {result.fyBreakdown.length > 0 && (
            <table className="w-full text-left border-collapse tabular-nums">
              <thead>
                <tr className="border-b border-orange-200 dark:border-slate-700">
                  <th className="py-2">Financial Year</th>
                  <th className="py-2 text-right">Days in India</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {result.fyBreakdown.map((row, idx) => (
                  <tr key={row.fyStartYear} className={idx === 0 ? 'font-bold bg-brand-50/50 dark:bg-slate-800/50' : ''}>
                    <td className="py-2">{row.fyLabel} {idx === 0 ? '(Target)' : ''}</td>
                    <td className="py-2 text-right">{row.daysInIndia} days</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="rounded-2xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 p-4 text-sm text-slate-700 dark:text-slate-300">
          <strong>FEMA 1999 Note:</strong> {result.femaNote}
        </div>
      </div>
    </section>
  );
};
