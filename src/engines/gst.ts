export interface IndianJurisdiction {
  code: string;
  name: string;
  type: 'state' | 'ut_legislature' | 'ut_no_legislature';
}

// Complete 28 Indian States & 8 Union Territories (36 GST Jurisdictions)
export const INDIAN_JURISDICTIONS: IndianJurisdiction[] = [
  { code: '37', name: 'Andhra Pradesh', type: 'state' },
  { code: '12', name: 'Arunachal Pradesh', type: 'state' },
  { code: '18', name: 'Assam', type: 'state' },
  { code: '10', name: 'Bihar', type: 'state' },
  { code: '22', name: 'Chhattisgarh', type: 'state' },
  { code: '30', name: 'Goa', type: 'state' },
  { code: '24', name: 'Gujarat', type: 'state' },
  { code: '06', name: 'Haryana', type: 'state' },
  { code: '02', name: 'Himachal Pradesh', type: 'state' },
  { code: '20', name: 'Jharkhand', type: 'state' },
  { code: '29', name: 'Karnataka', type: 'state' },
  { code: '32', name: 'Kerala', type: 'state' },
  { code: '23', name: 'Madhya Pradesh', type: 'state' },
  { code: '27', name: 'Maharashtra', type: 'state' },
  { code: '14', name: 'Manipur', type: 'state' },
  { code: '17', name: 'Meghalaya', type: 'state' },
  { code: '15', name: 'Mizoram', type: 'state' },
  { code: '13', name: 'Nagaland', type: 'state' },
  { code: '21', name: 'Odisha', type: 'state' },
  { code: '03', name: 'Punjab', type: 'state' },
  { code: '08', name: 'Rajasthan', type: 'state' },
  { code: '11', name: 'Sikkim', type: 'state' },
  { code: '33', name: 'Tamil Nadu', type: 'state' },
  { code: '36', name: 'Telangana', type: 'state' },
  { code: '16', name: 'Tripura', type: 'state' },
  { code: '09', name: 'Uttar Pradesh', type: 'state' },
  { code: '05', name: 'Uttarakhand', type: 'state' },
  { code: '19', name: 'West Bengal', type: 'state' },
  // 8 Union Territories
  { code: '35', name: 'Andaman and Nicobar Islands (UT)', type: 'ut_no_legislature' },
  { code: '04', name: 'Chandigarh (UT)', type: 'ut_no_legislature' },
  { code: '26', name: 'Dadra & Nagar Haveli and Daman & Diu (UT)', type: 'ut_no_legislature' },
  { code: '07', name: 'Delhi (NCT)', type: 'ut_legislature' },
  { code: '01', name: 'Jammu and Kashmir (UT)', type: 'ut_legislature' },
  { code: '38', name: 'Ladakh (UT)', type: 'ut_no_legislature' },
  { code: '31', name: 'Lakshadweep (UT)', type: 'ut_no_legislature' },
  { code: '34', name: 'Puducherry (UT)', type: 'ut_legislature' },
];

export const GST_2_SLABS = [
  { rate: 0, label: '0% (Nil / Essential)', category: 'Essential goods, fresh food, healthcare & education' },
  { rate: 0.25, label: '0.25% (Special)', category: 'Rough diamonds & precious stones' },
  { rate: 3, label: '3% (Bullion)', category: 'Gold, silver, platinum & jewellery' },
  { rate: 5, label: '5% (Merit)', category: 'Household essentials, packaged foods, economy transport' },
  { rate: 18, label: '18% (Standard)', category: 'Most services, electronics, industrial & consumer goods' },
  { rate: 40, label: '40% (Luxury / Sin)', category: 'GST 2.0 special demerit, luxury & sin goods slab' },
] as const;

export type GstMode = 'exclusive' | 'inclusive';
export type SupplyType = 'intra_state' | 'inter_state' | 'intra_ut';

export interface GstInput {
  amount: number;
  rate: number; // %
  mode: GstMode;
  originCode: string;
  destinationCode: string;
  isRcm: boolean;
}

export interface GstResult {
  baseAmount: number;
  totalGst: number;
  grossAmount: number;
  supplyType: SupplyType;
  cgstRate: number;
  cgstAmount: number;
  sgstRate: number;
  sgstAmount: number;
  utgstRate: number;
  utgstAmount: number;
  igstRate: number;
  igstAmount: number;
  isRcm: boolean;
  payableToSupplier: number;
  rcmPayableByRecipient: number;
  originName: string;
  destinationName: string;
}

export function calculateGst(input: GstInput): GstResult {
  const amount = Math.max(0, input.amount);
  const rate = Math.max(0, input.rate);

  const origin =
    INDIAN_JURISDICTIONS.find((j) => j.code === input.originCode) ?? INDIAN_JURISDICTIONS[13]; // Default Maharashtra
  const destination =
    INDIAN_JURISDICTIONS.find((j) => j.code === input.destinationCode) ?? origin;

  let supplyType: SupplyType;
  if (origin.code !== destination.code) {
    supplyType = 'inter_state';
  } else if (origin.type === 'ut_no_legislature') {
    supplyType = 'intra_ut';
  } else {
    supplyType = 'intra_state';
  }

  let baseAmount: number;
  let totalGst: number;
  let grossAmount: number;

  if (input.mode === 'exclusive') {
    baseAmount = amount;
    totalGst = (baseAmount * rate) / 100;
    grossAmount = baseAmount + totalGst;
  } else {
    grossAmount = amount;
    baseAmount = rate === 0 ? grossAmount : grossAmount / (1 + rate / 100);
    totalGst = grossAmount - baseAmount;
  }

  let cgstRate = 0;
  let cgstAmount = 0;
  let sgstRate = 0;
  let sgstAmount = 0;
  let utgstRate = 0;
  let utgstAmount = 0;
  let igstRate = 0;
  let igstAmount = 0;

  if (supplyType === 'inter_state') {
    igstRate = rate;
    igstAmount = totalGst;
  } else if (supplyType === 'intra_ut') {
    cgstRate = rate / 2;
    utgstRate = rate / 2;
    cgstAmount = totalGst / 2;
    utgstAmount = totalGst / 2;
  } else {
    cgstRate = rate / 2;
    sgstRate = rate / 2;
    cgstAmount = totalGst / 2;
    sgstAmount = totalGst / 2;
  }

  const payableToSupplier = input.isRcm ? baseAmount : grossAmount;
  const rcmPayableByRecipient = input.isRcm ? totalGst : 0;

  return {
    baseAmount,
    totalGst,
    grossAmount,
    supplyType,
    cgstRate,
    cgstAmount,
    sgstRate,
    sgstAmount,
    utgstRate,
    utgstAmount,
    igstRate,
    igstAmount,
    isRcm: input.isRcm,
    payableToSupplier,
    rcmPayableByRecipient,
    originName: origin.name,
    destinationName: destination.name,
  };
}
