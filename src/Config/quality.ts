import type { QualityTier, QualityTierConfig } from '../Types/quality';

export const QUALITY_TIERS = {
  low: { maxDpr: 1.0 },
  medium: { maxDpr: 1.4 },
  high: { maxDpr: 1.7 },
  ultra: { maxDpr: 2.0, supersample: 1.5 },
} as const satisfies Record<QualityTier, QualityTierConfig>;
