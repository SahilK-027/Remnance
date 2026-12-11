export type QualityTier = 'low' | 'medium' | 'high' | 'ultra';

export type QualityChoice = QualityTier | 'auto';

export type FoliageReach = 'near' | 'normal' | 'far' | 'veryFar';

export type FoliageChoice = FoliageReach | 'auto';

export interface QualityTierConfig {
  readonly maxDpr: number;
  readonly supersample?: number; // renders above the screen's own pixel ratio, capped at maxDpr
  readonly foliage: FoliageReach; // what Auto foliage picks on this tier
}

export interface FoliageReachConfig {
  readonly reach: number; // m, grass disc radius
  readonly lodDistance: number; // m
  readonly tileScale: number; // grass tile size over the config tile, same blade spacing
}

export interface QualityAutoConfig {
  readonly minFps: number; // a window below this drops one tier
  readonly windowMs: number;
  readonly calmWindows: number; // windows at or above minFps that end the watch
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
