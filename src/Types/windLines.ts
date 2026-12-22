interface Range {
  readonly min: number;
  readonly max: number;
}

export interface WindLinesConfig {
  readonly minSpeed: number;
  readonly fullSpeed: number;
  readonly stormSpeed: number;
  readonly interval: Range;
  readonly poolSize: number;
  readonly poolSizeStorm: number;
  readonly strands: Range;
  readonly strandSpeed: Range;
  readonly strandsStorm: number;
  readonly length: Range;
  readonly height: Range;
  readonly thickness: number;
  readonly thicknessGust: number;
  readonly tail: number;
  readonly opacity: number;
  readonly envMix: number;
  readonly envMixNight: number;
  readonly nightOpacity: number;
  readonly duration: number;
  readonly spawnRadius: number;
  readonly rough: {
    readonly extraStrands: number;
    readonly length: number;
    readonly height: Range;
    readonly width: number;
    readonly lift: number;
    readonly frequency: number;
  };
  readonly winterRoughness: number;
}

export interface AirTintConfig {
  readonly keyHue: number;
  readonly dayBrightness: number;
  readonly nightBrightness: number;
  readonly keyIntensityRef: number;
  readonly maxBrightness: number;
  readonly weatherDesat: number;
  readonly weatherDim: number;
  readonly weatherOpacityDrop: number;
  readonly nightLumLow: number;
  readonly nightLumHigh: number;
  readonly nightOpacity: number;
}

export interface WindLinesParams {
  intervalMin: number; // ms
  intervalMax: number; // ms
  duration: number;
  thickness: number;
  lengthMax: number;
  heightMax: number;
  spawnRadius: number;
}

export interface StrandShape {
  meanderAmplitude: number;
  meanderFrequency: number;
  meanderPhase: number;
  height: number;
  lateral: number;
  strand: number;
}
