export type PlacementKey = 'top-strip' | 'rail-panel' | 'footer-strip';
export type CreativeKind = 'image' | 'video' | 'html' | 'widget';

export interface ShowcaseCreative {
  id: string;
  kind: CreativeKind;
  weight: number;
  targetUrl?: string;
  newTab?: boolean;
  altText: string;
  // For 'image' or 'video'
  src?: string;
  mobileSrc?: string;
  width?: number;
  height?: number;
  // For 'html' or 'widget'
  markup?: string;
  // Route visibility: omit or ['*'] to show on all routes
  routes?: string[];
  excludeRoutes?: string[];
}

export interface ShowcaseConfigMap {
  'top-strip': ShowcaseCreative[];
  'rail-panel': ShowcaseCreative[];
  'footer-strip': ShowcaseCreative[];
}

export const SHOWCASE_CONFIG: ShowcaseConfigMap = {
  'top-strip': [
    {
      id: 'house-top-fy2627',
      kind: 'image',
      weight: 100,
      targetUrl: '/income-tax-calculator',
      newTab: false,
      altText: 'Ganaka FY 2026-27 Income Tax Calculator — New vs Old Regime Comparison',
      src: '/media/showcase/top-strip-house.svg',
      width: 970,
      height: 90,
      routes: ['*'],
    },
  ],
  'rail-panel': [
    {
      id: 'house-rail-nri',
      kind: 'image',
      weight: 100,
      targetUrl: '/nri-status-tracker',
      newTab: false,
      altText: 'Ganaka NRI Residential Status & Day Tracker for Section 6 Compliance',
      src: '/media/showcase/rail-panel-house.svg',
      width: 300,
      height: 600,
      routes: ['*'],
    },
  ],
  'footer-strip': [
    {
      id: 'house-footer-privacy',
      kind: 'image',
      weight: 100,
      targetUrl: '/',
      newTab: false,
      altText: 'Ganaka Local-First Finance Suite — Zero Data Leaves Your Device',
      src: '/media/showcase/footer-strip-house.svg',
      width: 970,
      height: 90,
      routes: ['*'],
    },
  ],
};

export function selectShowcaseCreative(
  placement: PlacementKey,
  currentRoute: string
): ShowcaseCreative | null {
  const pool = SHOWCASE_CONFIG[placement] ?? [];
  const eligible = pool.filter((item) => {
    if (item.excludeRoutes?.includes(currentRoute)) return false;
    if (!item.routes || item.routes.includes('*')) return true;
    return item.routes.includes(currentRoute);
  });

  if (eligible.length === 0) return null;
  if (eligible.length === 1) return eligible[0];

  // Deterministic weighted pick at static build time based on route hash
  const totalWeight = eligible.reduce((sum, item) => sum + Math.max(1, item.weight), 0);
  let hash = 0;
  for (let i = 0; i < currentRoute.length; i++) {
    hash = (hash * 31 + currentRoute.charCodeAt(i)) >>> 0;
  }
  let cursor = hash % totalWeight;
  for (const item of eligible) {
    cursor -= Math.max(1, item.weight);
    if (cursor < 0) return item;
  }
  return eligible[0];
}
