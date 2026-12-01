export type PlacementKey = 'top-strip' | 'rail-panel' | 'footer-strip';
export type CreativeKind = 'image' | 'video' | 'html' | 'widget';

export interface ShowcaseCreative {
  id: string;
  kind: CreativeKind;
  weight: number;
  targetUrl?: string;
  newTab?: boolean;
  altText: string;
  src?: string;
  mobileSrc?: string;
  width?: number;
  height?: number;
  markup?: string;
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
      id: 'house-top-contact',
      kind: 'image',
      weight: 100,
      targetUrl: 'mailto:pasupati@zohomail.in?subject=Ganaka%20Showcase%20Inquiry',
      newTab: false,
      altText: 'Partner with Ganaka — Email pasupati@zohomail.in',
      src: '/media/showcase/top-strip-house.svg',
      width: 970,
      height: 90,
      routes: ['*'],
    },
  ],
  'rail-panel': [
    {
      id: 'house-rail-contact',
      kind: 'image',
      weight: 100,
      targetUrl: 'mailto:pasupati@zohomail.in?subject=Ganaka%20Sidebar%20Inquiry',
      newTab: false,
      altText: 'Partner with Ganaka — Email pasupati@zohomail.in',
      src: '/media/showcase/rail-panel-house.svg',
      width: 300,
      height: 600,
      routes: ['*'],
    },
  ],
  'footer-strip': [
    {
      id: 'house-footer-contact',
      kind: 'image',
      weight: 100,
      targetUrl: 'mailto:pasupati@zohomail.in?subject=Ganaka%20Footer%20Inquiry',
      newTab: false,
      altText: 'Partner with Ganaka — Email pasupati@zohomail.in',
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
