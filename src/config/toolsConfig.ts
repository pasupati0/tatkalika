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
      'Reducing-balance EMI with processing fee + 18% GST true APR, prepayment simulator, floating rate reset & CSV amortization.',
    iconSvg:
      '<svg class="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z"/></svg>',
  },
  {
    id: 'gst',
    shortcut: '2',
    name: 'GST Calculator',
    shortName: 'GST 2.0',
    href: '/gst-calculator',
    badge: '2026 Slabs',
    description:
      'GST 2.0 slabs (0%, 0.25%, 3%, 5%, 18%, 40%) with CGST/SGST/UTGST/IGST across 28 States & 8 UTs plus RCM toggle.',
    iconSvg:
      '<svg class="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M9 14l6-6m-5.5.5h.01m4.99 5h.01M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16l3.5-2 3.5 2 3.5-2 3.5 2z"/></svg>',
  },
  {
    id: 'sip',
    shortcut: '3',
    name: 'SIP Calculator',
    shortName: 'SIP',
    href: '/sip-calculator',
    badge: 'SEBI & 12.5% LTCG',
    description:
      'Monthly/Quarterly SIP, Annual Step-Up, Lumpsum hybrid, inflation-adjusted real corpus & 12.5% equity LTCG post-tax modeler.',
    iconSvg:
      '<svg class="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6"/></svg>',
  },
  {
    id: 'income-tax',
    shortcut: '4',
    name: 'Income Tax Calculator',
    shortName: 'Income Tax',
    href: '/income-tax-calculator',
    badge: 'FY 2026-27',
    description:
      'Compare New Regime (Sec 157 ₹12L rebate) vs Old Regime (HRA, 80C/80D/24b) with full NRI toggle, NRO TDS & marginal relief.',
    iconSvg:
      '<svg class="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M9 7h6m0 10v-3m-3 3h.01M9 17h.01M9 14h.01M12 14h.01M15 11h.01M12 11h.01M9 11h.01M7 21h10a2 2 0 002-2V5a2 2 0 00-2-2H7a2 2 0 00-2 2v14a2 2 0 002 2z"/></svg>',
  },
  {
    id: 'nri-tracker',
    shortcut: '5',
    name: 'NRI Status & Day Tracker',
    shortName: 'NRI Days',
    href: '/nri-status-tracker',
    badge: 'Sec 6 & FEMA',
    description:
      'Log India arrival/departure dates (inclusive) to compute ROR/RNOR/NRI status, 120/182-day rules, Sec 6(7) & safe days left.',
    iconSvg:
      '<svg class="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M3.055 11H5a2 2 0 012 2v1a2 2 0 002 2 2 2 0 012 2v2.945M8 3.935V5.5A2.5 2.5 0 0010.5 8h.5a2 2 0 012 2 2 2 0 104 0 2 2 0 012-2h1.064M15 20.488V18a2 2 0 012-2h3.064M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>',
  },
  {
    id: 'remittance',
    shortcut: '6',
    name: 'INR Currency & Remittance',
    shortName: 'LRS & FX',
    href: '/inr-remittance-calculator',
    badge: 'RBI LRS & TCS',
    description:
      'Bidirectional INR ⇄ FX converter with bank spread analyzer, Rule 32(2)(b) forex GST, $250k LRS cap & FY 2026-27 Sec 394(1) TCS.',
    iconSvg:
      '<svg class="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4"/></svg>',
  },
];
