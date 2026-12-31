export type Rgb = readonly [number, number, number];

export interface CrystalCut {
  readonly sides: number;
  readonly top?: number; // absent when the crystal is sliced flat
  readonly slant?: number;
  readonly rings: readonly (readonly [number, number])[];
  readonly tip: number;
  readonly belt: number;
}

export interface CrystalPalette {
  readonly deep: Rgb;
  readonly body: Rgb;
  readonly tip: Rgb;
  readonly pale: Rgb;
  readonly glow: Rgb;
  readonly shade: Rgb;
}

export interface CrystalRibbon {
  readonly turns: number;
  readonly from: number;
  readonly to: number;
  readonly start: number;
  readonly width: number;
  readonly radius: number;
  readonly spin: number;
}

export interface KeyCrystalsConfig {
  readonly size: number;
  readonly phaseStep: number;
  readonly spin: number;
  readonly cuts: readonly CrystalCut[];
  readonly palettes: readonly CrystalPalette[];
  readonly ribbon: { readonly rise: number; readonly opacity: number };
  readonly ribbons: readonly CrystalRibbon[];
  readonly specks: {
    readonly count: number;
    readonly radius: readonly [number, number];
    readonly height: readonly [number, number];
    readonly size: readonly [number, number];
    readonly spin: number;
    readonly rise: number;
    readonly rate: readonly [number, number];
    readonly reach: number;
    readonly waist: number;
  };
  readonly burst: {
    readonly count: number;
    readonly size: readonly [number, number];
    readonly waist: number;
  };
  readonly halo: { readonly reach: number; readonly strength: number };
  readonly farGlow: { readonly size: number; readonly opacity: number };
}
