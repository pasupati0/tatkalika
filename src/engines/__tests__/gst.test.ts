import { describe, it, expect } from 'vitest';
import { calculateGst, INDIAN_JURISDICTIONS } from '../gst';

describe('GST 2.0 India Engine', () => {
  it('contains all 28 States and 8 Union Territories (36 jurisdictions)', () => {
    const states = INDIAN_JURISDICTIONS.filter((j) => j.type === 'state');
    const uts = INDIAN_JURISDICTIONS.filter((j) => j.type !== 'state');
    expect(states.length).toBe(28);
    expect(uts.length).toBe(8);
  });

  it('splits Intra-State 18% GST into 9% CGST + 9% SGST (Exclusive)', () => {
    const res = calculateGst({
      amount: 100_000,
      rate: 18,
      mode: 'exclusive',
      originCode: '27', // Maharashtra
      destinationCode: '27',
      isRcm: false,
    });
    expect(res.supplyType).toBe('intra_state');
    expect(res.cgstAmount).toBe(9_000);
    expect(res.sgstAmount).toBe(9_000);
    expect(res.igstAmount).toBe(0);
    expect(res.grossAmount).toBe(118_000);
  });

  it('applies 100% IGST for Inter-State supply on 40% GST 2.0 luxury slab', () => {
    const res = calculateGst({
      amount: 50_000,
      rate: 40,
      mode: 'exclusive',
      originCode: '27', // Maharashtra
      destinationCode: '29', // Karnataka
      isRcm: false,
    });
    expect(res.supplyType).toBe('inter_state');
    expect(res.igstRate).toBe(40);
    expect(res.igstAmount).toBe(20_000);
    expect(res.grossAmount).toBe(70_000);
  });

  it('applies CGST + UTGST for Union Territory without legislature (Chandigarh)', () => {
    const res = calculateGst({
      amount: 10_000,
      rate: 5,
      mode: 'exclusive',
      originCode: '04', // Chandigarh UT
      destinationCode: '04',
      isRcm: false,
    });
    expect(res.supplyType).toBe('intra_ut');
    expect(res.cgstAmount).toBe(250);
    expect(res.utgstAmount).toBe(250);
    expect(res.sgstAmount).toBe(0);
  });

  it('reverses Inclusive GST accurately and separates RCM liability', () => {
    const res = calculateGst({
      amount: 118_000,
      rate: 18,
      mode: 'inclusive',
      originCode: '37', // Andhra Pradesh
      destinationCode: '37',
      isRcm: true,
    });
    expect(res.baseAmount).toBeCloseTo(100_000, 2);
    expect(res.totalGst).toBeCloseTo(18_000, 2);
    expect(res.payableToSupplier).toBeCloseTo(100_000, 2);
    expect(res.rcmPayableByRecipient).toBeCloseTo(18_000, 2);
  });
});
