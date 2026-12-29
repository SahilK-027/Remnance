export type QualityTier = 'low' | 'medium' | 'high' | 'ultra';

export type QualityChoice = QualityTier | 'auto';

export type FoliageReach = 'near' | 'normal' | 'far' | 'veryFar';

export type FoliageChoice = FoliageReach | 'auto';

export interface QualityTierConfig {
  readonly maxDpr: number;
  readonly supersample?: number; // renders above the screen's own pixel ratio, capped at maxDpr
  readonly foliage: FoliageReach;
}

export interface FoliageReachConfig {
  readonly reach: number;
  readonly lodDistance: number;
  readonly tileScale: number;
}

export interface QualityAutoConfig {
  readonly minFps: number;
  readonly windowMs: number;
  readonly calmWindows: number;
}

export interface QualityEvents {
  changed: undefined;
  lowered: QualityTier;
  chosen: QualityChoice;
  settled: QualityTier;
}

export interface QualityOption {
  readonly tier: QualityTier;
  readonly label: string;
  readonly note: string;
}

export interface QualityPickerEvents {
  chosen: QualityTier;
}
