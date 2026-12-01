import { describe, it, expect } from 'vitest';
import { evaluateNriResidentialStatus, countDaysPerFy } from '../nriTracker';

describe('NRI Residential Status Tracker (Section 6, ITA 2025)', () => {
  it('counts BOTH arrival and departure days as days in India', () => {
    const counts = countDaysPerFy([
      { id: '1', arrivalDate: '2026-04-10', departureDate: '2026-04-15' },
    ]);
    expect(counts.get(2026)).toBe(6);
  });

  it('classifies Indian Citizen/PIO visiting with >₹15L income & 120–181 days + 365 prior days as RNOR', () => {
    const res = evaluateNriResidentialStatus({
      targetFyStartYear: 2026,
      category: 'indian_citizen_or_pio_visiting',
      indianIncomeExceeds15L: true,
      isIndianCitizen: true,
      notLiableToTaxAbroad: false,
      residentYearsInPreceding10FYs: 5,
      trips: [
        { id: 't1', arrivalDate: '2026-05-01', departureDate: '2026-09-07' },
        { id: 't2', arrivalDate: '2025-05-01', departureDate: '2025-11-16' },
        { id: 't3', arrivalDate: '2024-05-01', departureDate: '2024-11-16' },
      ],
    });
    expect(res.currentFyDays).toBe(130);
    expect(res.prev4FyDays).toBe(400);
    expect(res.status).toBe('RNOR');
  });

  it('supports manual_days input mode for ROR vs RNOR classification', () => {
    const ror = evaluateNriResidentialStatus({
      targetFyStartYear: 2026,
      inputMode: 'manual_days',
      manualDays: { currentFyDays: 200, prev4FyDays: 500, prev7FyDays: 800 },
      category: 'indian_citizen_or_pio_visiting',
      indianIncomeExceeds15L: false,
      isIndianCitizen: true,
      notLiableToTaxAbroad: false,
      residentYearsInPreceding10FYs: 2,
      trips: [],
    });
    expect(ror.status).toBe('ROR');

    const rnor = evaluateNriResidentialStatus({
      targetFyStartYear: 2026,
      inputMode: 'manual_days',
      manualDays: { currentFyDays: 200, prev4FyDays: 500, prev7FyDays: 800 },
      category: 'indian_citizen_or_pio_visiting',
      indianIncomeExceeds15L: false,
      isIndianCitizen: true,
      notLiableToTaxAbroad: false,
      residentYearsInPreceding10FYs: 1, // < 2 -> drops to RNOR
      trips: [],
    });
    expect(rnor.status).toBe('RNOR');
  });

  it('triggers Section 6(7) Deemed Residency (RNOR) for stateless Indian citizen with >₹15L Indian income', () => {
    const res = evaluateNriResidentialStatus({
      targetFyStartYear: 2026,
      category: 'indian_citizen_or_pio_visiting',
      indianIncomeExceeds15L: true,
      isIndianCitizen: true,
      notLiableToTaxAbroad: true,
      residentYearsInPreceding10FYs: 0,
      trips: [{ id: 't1', arrivalDate: '2026-12-01', departureDate: '2026-12-20' }],
    });
    expect(res.deemedResidentTriggered).toBe(true);
    expect(res.status).toBe('RNOR');
  });
});
