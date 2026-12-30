import type * as THREE from 'three';
import type VillageFloors from '../Game/World/Villages/VillageFloors';
import type { BurnUniforms } from './fire';
import type { FoliageReachConfig } from './quality';

type Pair = readonly [number, number];

export interface GrassBladeConfig {
  readonly widthRatio: number;
  readonly heightRatio: number;
  readonly heightRandomness: number;
  readonly height: number;
  readonly levels: readonly number[];
  readonly levelWidths: readonly number[];
}

export interface GrassTuftConfig {
  readonly cells: number;
  readonly spread: number;
  readonly heightVariation: number;
  readonly irregular: number;
  readonly bigShare: number;
  readonly fan: number;
}

export interface GrassColorsConfig {
  readonly dark: number;
  readonly light: number;
  readonly paintDark: number;
  readonly paintLight: number;
}

export interface GrassSeasonConfig {
  readonly height: number;
  readonly dry: number;
  readonly tint: number;
  readonly density: number;
  readonly tipBleach: number;
  readonly driftRusset: number;
}

export interface GrassMeadowConfig {
  readonly heightRange: Pair;
  readonly widthRange: Pair;
  readonly densityRange: Pair;
  readonly forestShade: number;
  readonly altitude: readonly [number, number, number];
  readonly slopeShort: number;
  readonly wetLush: number;
  readonly clump: Pair;
  readonly edgeShort: number;
  readonly openBoost: number;
  readonly low: Pair;
  readonly tuft: readonly [number, number, number, number];
  readonly lean: number;
  readonly tint: number;
  readonly driftStrength: number;
  readonly edgeBlend: number;
  readonly rootBlend: number;
  readonly rootDarken: number;
}

export interface GrassConfig {
  readonly bladesPerAxis: number;
  readonly tileSize: number;
  readonly chunksPerAxis: number;
  readonly maxBladesPerAxis: number;
  readonly fadeRadius: number;
  readonly lodDistance: number;
  readonly forwardBias: number;
  readonly forwardBiasSmoothing: number;
  readonly aimBiasScale: number;
  readonly aimBiasTime: number;
  readonly cullMargin: number;
  readonly cullHeight: number;
  readonly cullRadiusMargin: number;
  readonly seed: number;
  readonly blade: GrassBladeConfig;
  readonly tuft: GrassTuftConfig;
  readonly colors: GrassColorsConfig;
  readonly season: GrassSeasonConfig;
  readonly presence: { readonly threshold: number; readonly softness: number };
  readonly meadow: GrassMeadowConfig;
  readonly ground: {
    readonly normalStrength: number;
    readonly normalScale: number;
    readonly rockNoiseScale: number;
  };
  readonly wind: {
    readonly speedScale: number;
    readonly amplitudeMin: number;
    readonly amplitudePerSpeed: number;
    readonly waveTiling: number;
    readonly waveStrength: number;
    readonly baseTiling: number;
    readonly baseStrength: number;
  };
  readonly push: {
    readonly radius: number;
    readonly strength: number;
    readonly velocitySmoothing: number;
  };
  readonly clearings: {
    readonly shrineRadius: number;
    readonly springRadius: number;
    readonly minHeight: number;
    readonly springPickInterval: number;
  };
  readonly useForestCover: boolean;
}

export interface GrassSetup {
  readonly distribution: Float32Array; // rgba per texel: noise a, noise b, meadow, drift
  readonly heights: Float32Array; // one per terrain mesh vertex, row = z
  readonly heightSize: number; // vertices per side
  readonly noiseHeight: THREE.Texture;
  readonly noiseNormal: THREE.Texture;
  readonly forestCover: THREE.Texture;
  readonly snowNoise: THREE.Texture;
  readonly burn: BurnUniforms;
  readonly floors: VillageFloors;
  readonly reach: FoliageReachConfig;
}

export interface GrassColors {
  readonly dark: THREE.Color;
  readonly light: THREE.Color;
  readonly paintDark: THREE.Color;
  readonly paintLight: THREE.Color;
}

export interface GrassParams {
  tileSize: number;
  density: number;
  fadeRadius: number;
  lodDistance: number;
  forwardBias: number;
  readonly colors: GrassColors;
  height: number;
  presenceThreshold: number;
  presenceSoftness: number;
  seasonHeight: number;
  seasonDry: number;
  seasonTint: number;
  seasonDensity: number;
  tipBleach: number;
  driftRusset: number;
  seasonSnow: number;
  lean: number;
  windWaveStrength: number;
  windBaseStrength: number;
  pushRadius: number;
  pushStrength: number;
  velocitySmoothing: number;
  useForestCover: boolean;
}

export interface GrassChunk {
  readonly instance: number;
  readonly start: number; // first index of the full blades in the batched index buffer
  readonly count: number;
  readonly lodStart: number; // first index of the far blades, same vertices
  readonly lodCount: number;
  readonly cells: {
    readonly x0: number;
    readonly x1: number;
    readonly z0: number;
    readonly z1: number;
  };
  readonly bounds: {
    readonly minX: number;
    readonly maxX: number;
    readonly minZ: number;
    readonly maxZ: number;
  };
  cameraDistanceSq: number;
  useLod: boolean;
}

export interface GrassBladeInputs {
  readonly centers: Float32Array;
  readonly heights: Float32Array;
}

export type GrassUniforms = Record<string, THREE.IUniform>;
