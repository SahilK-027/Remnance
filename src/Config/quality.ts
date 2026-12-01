import type {
  FoliageReach,
  FoliageReachConfig,
  QualityAutoConfig,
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

export const FOLIAGE_REACHES = {
  near: { reach: 11, lodDistance: 7, tileScale: 1 },
  normal: { reach: 13.5, lodDistance: 9.5, tileScale: 1 },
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
