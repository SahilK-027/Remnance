export type QualityTier = 'low' | 'medium' | 'high' | 'ultra';

export interface QualityTierConfig {
  readonly maxDpr: number;
  readonly supersample?: number;
}
