export interface CalculatorToolMeta {
  id: string;
  shortcut: string;
  name: string;
  shortName: string;
  href: string;
  badge: string;
  description: string;
  iconSvg: string;
}

export const CALCULATOR_TOOLS: CalculatorToolMeta[] = [
  {
    id: 'emi',
    shortcut: '1',
    name: 'EMI Calculator',
    shortName: 'EMI',
    href: '/emi-calculator',
    badge: 'RBI KFS & APR',
    description:
      'Calculate monthly home loan, car loan, personal loan, or No-Cost EMI and prepayment savings.',
    iconSvg:
      '<svg class="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z"/></svg>',
  },
  {
    id: 'gst',
    shortcut: '2',
    name: 'GST Calculator',
    shortName: 'GST 2.0',
    href: '/gst-calculator',
    badge: '2026 Slabs',
    description:
      'Add or remove GST (5%, 18%, 40%) and split CGST, SGST, or IGST for Indian bills and invoices.',
    iconSvg:
      '<svg class="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M9 14l6-6m-5.5.5h.01m4.99 5h.01M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16l3.5-2 3.5 2 3.5-2 3.5 2z"/></svg>',
  },
  {
    id: 'sip',
    shortcut: '3',
    name: 'SIP Calculator',
    shortName: 'SIP',
    href: '/sip-calculator',
    badge: 'SEBI & 12.5% LTCG',
    description:
      'Estimate mutual fund SIP returns, yearly step-up growth, inflation impact, and final wealth.',
    iconSvg:
      '<svg class="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6"/></svg>',
  },
  {
    id: 'income-tax',
    shortcut: '4',
    name: 'Income Tax Calculator',
    shortName: 'Income Tax',
    href: '/income-tax-calculator',
    badge: 'FY 2026-27',
    description:
      'Compare New vs Old Tax Regime for FY 2026-27, calculate salary tax, HRA, and NRI tax savings.',
    iconSvg:
      '<svg class="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M9 7h6m0 10v-3m-3 3h.01M9 17h.01M9 14h.01M12 14h.01M15 11h.01M12 11h.01M9 11h.01M7 21h10a2 2 0 002-2V5a2 2 0 00-2-2H7a2 2 0 00-2 2v14a2 2 0 002 2z"/></svg>',
  },
  {
    id: 'nri-tracker',
    shortcut: '5',
    name: 'NRI Status & Day Tracker',
    shortName: 'NRI Days',
    href: '/nri-status-tracker',
    badge: 'Sec 6 & FEMA',
    description:
      'Count your days in India from travel dates to check NRI, RNOR, or Resident status and safe days left.',
    iconSvg:
      '<svg class="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M3.055 11H5a2 2 0 012 2v1a2 2 0 002 2 2 2 0 012 2v2.945M8 3.935V5.5A2.5 2.5 0 0010.5 8h.5a2 2 0 012 2 2 2 0 104 0 2 2 0 012-2h1.064M15 20.488V18a2 2 0 012-2h3.064M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>',
  },
  {
    id: 'currency-converter',
    shortcut: '6',
    name: 'Currency Converter',
    shortName: 'Currency',
    href: '/currency-converter',
    badge: '200+ Currencies',
    description:
      'Convert INR and 200+ global currencies with latest reference rates, custom overrides, and bank FX markup.',
    iconSvg:
      '<svg class="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4"/></svg>',
  },
  {
    id: 'remittance',
    shortcut: '7',
    name: 'Remittance Calculator',
    shortName: 'Remittance',
    href: '/remittance-calculator',
    badge: 'RBI LRS & TCS',
    description:
      'Calculate international money transfer costs from India including bank fees, forex GST, TCS, and LRS limit.',
    iconSvg:
      '<svg class="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8"/></svg>',
  },
];
