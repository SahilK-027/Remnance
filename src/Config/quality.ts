import type {
  FoliageReach,
  FoliageReachConfig,
  PaintedLakeConfig,
  QualityAutoConfig,
  QualityOption,
  QualityTier,
  QualityTierConfig,
} from '../Types/quality';

export const QUALITY_TIER_ORDER = [
  'low',
  'medium',
  'high',
  'ultra',
] as const satisfies readonly QualityTier[];

export const QUALITY_TIERS = {
  low: { maxDpr: 1.0, foliage: 'near' },
  medium: { maxDpr: 1.4, foliage: 'normal' },
  high: { maxDpr: 1.7, foliage: 'far' },
  ultra: { maxDpr: 2.0, supersample: 1.5, foliage: 'far' },
} as const satisfies Record<QualityTier, QualityTierConfig>;

// tileScale keeps the grass tile just wide enough that reach stays under 0.48 of it
export const FOLIAGE_REACHES = {
  near: { reach: 11, lodDistance: 7, tileScale: 339 / 501 },
  normal: { reach: 13.5, lodDistance: 9.5, tileScale: 417 / 501 },
  far: { reach: 16, lodDistance: 12, tileScale: 1 },
  veryFar: { reach: 19, lodDistance: 14, tileScale: 589 / 501 },
} as const satisfies Record<FoliageReach, FoliageReachConfig>;

export const QUALITY_AUTO = {
  minFps: 45,
  windowMs: 4000,
  calmWindows: 3,
} as const satisfies QualityAutoConfig;

export const QUALITY_MACHINE = {
  minCores: 5, // fewer logical cores caps the guess at low
  minMemory: 5, // GB, less caps the guess at low
  maxScreenPixels: 9e6, // backbuffer pixels at up to 2× pixel ratio, above this the guess drops a tier
} as const;

export const QUALITY_OPTIONS = [
  {
    tier: 'low',
    label: 'Low',
    note: 'Runs smoothest. Best for laptops.',
  },
  {
    tier: 'medium',
    label: 'Medium',
    note: 'Balanced.',
  },
  {
    tier: 'high',
    label: 'High',
    note: 'Sharper picture. Needs a good graphics card.',
  },
  {
    tier: 'ultra',
    label: 'Ultra',
    note: 'Sharpest picture. Needs a strong graphics card.',
  },
] as const satisfies readonly QualityOption[];

export const PAINTED_LAKE = {
  scene: {
    art: '/assets/ui/intro/intro_scene_11.svg',
    duration: 0,
    minDuration: 0,
    pan: 0,
    weather: null,
    tint: null,
    isCreeping: false,
    palette: {
      top: '#a5a096',
      bottom: '#beb9ad',
      fog: '#afa99d',
      glow: '#c8c0b3',
      fogAmount: 0.4,
      veil: 0,
      veilTo: null,
      ink: '#151317',
    },
    lines: [],
  },
  sway: { reach: 14, every: 40 }, // painting units the layers drift each way, time there and back
  boat: { from: -480, to: 1620, start: 60, y: 556, speed: 30 }, // out of the picture at both ends, so it comes round unseen
  paddle: { frames: 22, fps: 12 },
  koi: { every: 9, at: 2.6, length: 1.5, spots: [930, 470], across: 170 },
  blink: { every: 3.7, length: 0.14 },
} as const satisfies PaintedLakeConfig;

export const QUALITY_PICKER = {
  ultraFrom: ['high', 'ultra'], // guesses that are offered Ultra too
  fade: 0.35,
} as const;
