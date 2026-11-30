import { describe, it, expect } from 'vitest';
import { evaluateNriResidentialStatus, countDaysPerFy } from '../nriTracker';

describe('NRI Residential Status Tracker (Section 6, ITA 2025)', () => {
  it('counts BOTH arrival and departure days as days in India', () => {
    const counts = countDaysPerFy([
      { id: '1', arrivalDate: '2026-04-10', departureDate: '2026-04-15' },
    ]);
    // 10, 11, 12, 13, 14, 15 -> 6 days inclusive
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
        // 130 days in FY 2026-27
        { id: 't1', arrivalDate: '2026-05-01', departureDate: '2026-09-07' },
        // 400 days across prior 4 FYs
        { id: 't2', arrivalDate: '2025-05-01', departureDate: '2025-11-16' }, // 200 days in FY 2025-26
        { id: 't3', arrivalDate: '2024-05-01', departureDate: '2024-11-16' }, // 200 days in FY 2024-25
      ],
    });
    expect(res.currentFyDays).toBe(130);
    expect(res.prev4FyDays).toBe(400);
    expect(res.status).toBe('RNOR');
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

  it('computes safe days remaining accurately for NRI', () => {
    const res = evaluateNriResidentialStatus({
      targetFyStartYear: 2026,
      category: 'indian_citizen_or_pio_visiting',
      indianIncomeExceeds15L: false,
      isIndianCitizen: true,
      notLiableToTaxAbroad: false,
      residentYearsInPreceding10FYs: 0,
      trips: [{ id: 't1', arrivalDate: '2026-06-01', departureDate: '2026-06-30' }], // 30 days
    });
    expect(res.status).toBe('NRI');
    expect(res.applicableThresholdDays).toBe(182);
    expect(res.safeDaysRemaining).toBe(151); // 181 - 30
  });
});
