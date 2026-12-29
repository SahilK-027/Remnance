import type { IntroScene } from './intro';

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

export interface PaintedLakeConfig {
  readonly scene: IntroScene;
  readonly sway: { readonly reach: number; readonly every: number };
  readonly boat: {
    readonly from: number;
    readonly to: number;
    readonly start: number;
    readonly y: number;
    readonly speed: number;
  };
  readonly paddle: { readonly frames: number; readonly fps: number };
  readonly koi: {
    readonly every: number;
    readonly at: number;
    readonly length: number;
    readonly spots: readonly number[]; // where it leaves the water, in turn
    readonly across: number;
  };
  readonly blink: { readonly every: number; readonly length: number };
}
