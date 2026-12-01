export interface IndiaTrip {
  id: string;
  arrivalDate: string; // YYYY-MM-DD
  departureDate: string; // YYYY-MM-DD
  note?: string;
}

export type NriCategory =
  | 'general'
  | 'indian_citizen_leaving_employment'
  | 'indian_citizen_or_pio_visiting';

export type NriInputMode = 'travel_log' | 'manual_days';
export type ResidentialStatusCode = 'ROR' | 'RNOR' | 'NRI';

export interface ManualDayCounts {
  currentFyDays: number;
  prev4FyDays: number;
  prev7FyDays: number;
}

export interface NriTrackerInput {
  targetFyStartYear: number; // e.g., 2026 for FY 2026-27 (Apr 1, 2026 – Mar 31, 2027)
  inputMode?: NriInputMode;
  manualDays?: ManualDayCounts;
  trips: IndiaTrip[];
  category: NriCategory;
  indianIncomeExceeds15L: boolean;
  isIndianCitizen: boolean;
  notLiableToTaxAbroad: boolean; // Triggers Section 6(7) Deemed Residency if citizen + >₹15L
  residentYearsInPreceding10FYs: number; // 0 to 10 (for ROR vs RNOR test)
}

export interface FyDayCount {
  fyStartYear: number;
  fyLabel: string;
  daysInIndia: number;
}

export interface NriTrackerResult {
  targetFyLabel: string;
  inputMode: NriInputMode;
  currentFyDays: number;
  prev4FyDays: number;
  prev7FyDays: number;
  applicableThresholdDays: number;
  safeDaysRemaining: number;
  status: ResidentialStatusCode;
  statusFullName: string;
  reason: string;
  deemedResidentTriggered: boolean;
  fyBreakdown: FyDayCount[]; // Target FY + preceding 7 FYs (populated in travel_log mode)
  femaNote: string;
}

function parseUtcDate(dateStr: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return null;
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) {
    return null;
  }
  return dt;
}

function formatUtcDate(dt: Date): string {
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dt.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getFyStartYearForDate(dt: Date): number {
  const year = dt.getUTCFullYear();
  const month = dt.getUTCMonth() + 1;
  return month >= 4 ? year : year - 1;
}

export function formatFyLabel(startYear: number): string {
  const nextShort = String((startYear + 1) % 100).padStart(2, '0');
  return `FY ${startYear}-${nextShort}`;
}

export function countDaysPerFy(trips: IndiaTrip[]): Map<number, number> {
  const uniqueDaysByFy = new Map<number, Set<string>>();

  for (const trip of trips) {
    const start = parseUtcDate(trip.arrivalDate);
    const end = parseUtcDate(trip.departureDate);
    if (!start || !end || end < start) continue;

    const diffDays = Math.round((end.getTime() - start.getTime()) / 86_400_000);
    if (diffDays > 3660) continue;

    const cursor = new Date(start.getTime());
    for (let i = 0; i <= diffDays; i++) {
      const fy = getFyStartYearForDate(cursor);
      let set = uniqueDaysByFy.get(fy);
      if (!set) {
        set = new Set<string>();
        uniqueDaysByFy.set(fy, set);
      }
      set.add(formatUtcDate(cursor));
      cursor.setUTCDate(cursor.getUTCDate() + 1);
    }
  }

  const counts = new Map<number, number>();
  for (const [fy, daySet] of uniqueDaysByFy.entries()) {
    counts.set(fy, daySet.size);
  }
  return counts;
}

export function evaluateNriResidentialStatus(input: NriTrackerInput): NriTrackerResult {
  const inputMode: NriInputMode = input.inputMode ?? 'travel_log';
  const targetFy = input.targetFyStartYear;

  let currentFyDays = 0;
  let prev4FyDays = 0;
  let prev7FyDays = 0;
  const fyBreakdown: FyDayCount[] = [];

  if (inputMode === 'manual_days') {
    currentFyDays = Math.max(0, Math.min(366, Math.round(input.manualDays?.currentFyDays ?? 0)));
    prev4FyDays = Math.max(0, Math.min(1461, Math.round(input.manualDays?.prev4FyDays ?? 0)));
    prev7FyDays = Math.max(
      prev4FyDays,
      Math.min(2557, Math.round(input.manualDays?.prev7FyDays ?? prev4FyDays))
    );
  } else {
    const fyCounts = countDaysPerFy(input.trips);
    currentFyDays = fyCounts.get(targetFy) ?? 0;

    for (let y = targetFy - 1; y >= targetFy - 4; y--) {
      prev4FyDays += fyCounts.get(y) ?? 0;
    }
    for (let y = targetFy - 1; y >= targetFy - 7; y--) {
      prev7FyDays += fyCounts.get(y) ?? 0;
    }
    for (let y = targetFy; y >= targetFy - 7; y--) {
      fyBreakdown.push({
        fyStartYear: y,
        fyLabel: formatFyLabel(y),
        daysInIndia: fyCounts.get(y) ?? 0,
      });
    }
  }

  let applicableThresholdDays = 182;
  if (input.category === 'general') {
    applicableThresholdDays = prev4FyDays >= 365 ? 60 : 182;
  } else if (input.category === 'indian_citizen_leaving_employment') {
    applicableThresholdDays = 182;
  } else if (input.category === 'indian_citizen_or_pio_visiting') {
    if (input.indianIncomeExceeds15L && prev4FyDays >= 365) {
      applicableThresholdDays = 120;
    } else {
      applicableThresholdDays = 182;
    }
  }

  const safeDaysRemaining = Math.max(0, applicableThresholdDays - 1 - currentFyDays);

  let status: ResidentialStatusCode = 'NRI';
  let statusFullName = 'Non-Resident (NRI)';
  let reason = '';
  let deemedResidentTriggered = false;

  if (currentFyDays >= 182) {
    const isRor = input.residentYearsInPreceding10FYs >= 2 && prev7FyDays >= 730;
    if (isRor) {
      status = 'ROR';
      statusFullName = 'Resident and Ordinarily Resident (ROR)';
      reason = `Stayed ${currentFyDays} days (≥ 182 days) in ${formatFyLabel(targetFy)}, resident in ${input.residentYearsInPreceding10FYs} of 10 preceding FYs (≥ 2), and stayed ${prev7FyDays} days (≥ 730) in preceding 7 FYs.`;
    } else {
      status = 'RNOR';
      statusFullName = 'Resident but Not Ordinarily Resident (RNOR)';
      reason = `Stayed ${currentFyDays} days (≥ 182 days) in ${formatFyLabel(targetFy)}, but did not meet both ROR additional conditions (≥ 2 of 10 preceding FYs resident & ≥ 730 days in 7 preceding FYs).`;
    }
  } else if (
    input.category === 'general' &&
    currentFyDays >= 60 &&
    prev4FyDays >= 365
  ) {
    const isRor = input.residentYearsInPreceding10FYs >= 2 && prev7FyDays >= 730;
    if (isRor) {
      status = 'ROR';
      statusFullName = 'Resident and Ordinarily Resident (ROR)';
      reason = `Met 60-day (${currentFyDays} days) + 365-day in 4 preceding FYs (${prev4FyDays} days) rule, plus both ROR additional tests.`;
    } else {
      status = 'RNOR';
      statusFullName = 'Resident but Not Ordinarily Resident (RNOR)';
      reason = `Met 60-day + 365-day rule (${currentFyDays} days in FY, ${prev4FyDays} days in prior 4 FYs), but qualifies as RNOR under additional conditions.`;
    }
  } else if (
    input.category === 'indian_citizen_or_pio_visiting' &&
    input.indianIncomeExceeds15L &&
    currentFyDays >= 120 &&
    prev4FyDays >= 365
  ) {
    status = 'RNOR';
    statusFullName = 'Resident but Not Ordinarily Resident (RNOR)';
    reason = `Indian Citizen/PIO visiting India with Indian income > ₹15 lakh stayed ${currentFyDays} days (120–181 days) and ${prev4FyDays} days (≥ 365) in preceding 4 FYs — classified as RNOR under Section 6.`;
  } else if (
    input.isIndianCitizen &&
    input.indianIncomeExceeds15L &&
    input.notLiableToTaxAbroad
  ) {
    deemedResidentTriggered = true;
    status = 'RNOR';
    statusFullName = 'Deemed Resident (RNOR under Section 6(7))';
    reason = `Indian citizen with Indian-source total income > ₹15 lakh who is not liable to tax in any other country/territory is a Deemed Resident (RNOR) under Section 6(7) of the Income-tax Act, 2025.`;
  } else {
    status = 'NRI';
    statusFullName = 'Non-Resident (NRI)';
    reason = `Stayed ${currentFyDays} days in ${formatFyLabel(targetFy)} (below the ${applicableThresholdDays}-day trigger threshold). Only Indian-sourced income is taxable in India.`;
  }

  const femaNote =
    currentFyDays > 182
      ? 'FEMA Advisory: Stay exceeded 182 days in the FY. Under FEMA 1999, residency depends on both >182 days in the preceding FY and intention to stay for an uncertain period (re-designate NRE/NRO accounts if returning permanently).'
      : 'FEMA Advisory: Under FEMA 1999, an individual leaving India for employment/business abroad is considered a Person Resident Outside India from the day of departure regardless of the 182-day count.';

  return {
    targetFyLabel: formatFyLabel(targetFy),
    inputMode,
    currentFyDays,
    prev4FyDays,
    prev7FyDays,
    applicableThresholdDays,
    safeDaysRemaining,
    status,
    statusFullName,
    reason,
    deemedResidentTriggered,
    fyBreakdown,
    femaNote,
  };
}
