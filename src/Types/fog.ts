import type * as THREE from 'three';
import type ForestCover from '../Game/World/Trees/ForestCover';
import type { DayPreset } from './dayNight';

export interface FogAltitudeConfig {
  readonly heightStart: number; // share of maxHeight, full fog below
  readonly heightFull: number; // share of maxHeight, thinnest above
  readonly minScale: number; // density multiplier at full height
}

export interface ForestInteriorConfig {
  readonly fogStartMul: number;
  readonly scatterMul: number;
  readonly fogDarken: number; // share the fog colour darkens
  readonly keyLightMul: number;
  readonly fillLightMul: number;
  readonly response: number; // 1/s
  readonly aboveGround: readonly [number, number]; // m over the ground: full effect, none
}

export interface CanopyConfig {
  readonly shade: number;
  readonly fleck: number;
  readonly fleckScale: number; // 1/m
  readonly top: number; // m above ground
  readonly nearRadius: number; // m, shade turns on when a deep wood is this close
  readonly nearThreshold: number; // deep forest value that counts as a wood
  readonly fadeResponse: number; // 1/s, how fast the shade fades on and off
}

export interface FogConfig {
  readonly aerialDesat: number;
  readonly skyMatch: number;
  readonly luminance: number;
  readonly milk: number;
  readonly max: number; // densest height fog share, keeps far silhouettes
  readonly ceilingRay: number; // 0 ceiling by point height, 1 by mid ray height
  readonly airDensity: number; // 1/m
  readonly airStart: number; // m
  readonly airMax: number;
  readonly climbStart: number; // m camera height the layer starts stretching up
  readonly climbStretch: number; // falloff divisor growth per metre above climbStart
  readonly inscatterWhite: number; // share the day glow pushes the fog colour to white
  readonly inscatterSunTint: number; // share of the sun glow colour on top
  readonly altitude: FogAltitudeConfig;
  readonly interior: ForestInteriorConfig;
  readonly canopy: CanopyConfig;
}

export interface FogOverride {
  enabled: boolean;
  fogScatterDensity: number;
  fogExtinctionDensity: number;
  fogScatterFalloff: number;
  fogExtinctionFalloff: number;
  fogStartDistance: number;
  fogInscatterStrength: number;
  fogCeiling: number;
  fogCeilingFade: number;
}

export interface FogUpdate {
  readonly current: DayPreset;
  readonly camera: THREE.Camera;
  readonly focus: THREE.Vector3;
  readonly groundHeight: number; // m under focus
  readonly sunDirection: THREE.Vector3;
  readonly sunGlow: THREE.Color;
  readonly forestCover: ForestCover;
  readonly delta: number;
}
