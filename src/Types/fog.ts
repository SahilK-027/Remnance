import type * as THREE from 'three';
import type ForestCover from '../Game/World/Trees/ForestCover';
import type { DayPreset } from './dayNight';

export interface FogAltitudeConfig {
  readonly heightStart: number; // share of maxHeight, full fog below
  readonly heightFull: number; // share of maxHeight, thinnest above
  readonly minScale: number;
}

export interface ForestInteriorConfig {
  readonly fogStartMul: number;
  readonly scatterMul: number;
  readonly fogDarken: number;
  readonly keyLightMul: number;
  readonly fillLightMul: number;
  readonly response: number;
  readonly aboveGround: readonly [number, number];
}

export interface CanopyConfig {
  readonly shade: number;
  readonly fleck: number;
  readonly fleckScale: number;
  readonly top: number;
  readonly nearRadius: number;
  readonly nearThreshold: number; // deep forest value that counts as a wood
  readonly fadeResponse: number;
}

export interface FogConfig {
  readonly aerialDesat: number;
  readonly skyMatch: number;
  readonly luminance: number;
  readonly milk: number;
  readonly max: number;
  readonly ceilingRay: number; // 0 ceiling by point height, 1 by mid ray height
  readonly airDensity: number;
  readonly airStart: number;
  readonly airMax: number;
  readonly climbStart: number; // m camera height the layer starts stretching up
  readonly climbStretch: number; // falloff divisor growth per metre above climbStart
  readonly inscatterWhite: number;
  readonly inscatterSunTint: number;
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
  readonly groundHeight: number;
  readonly sunDirection: THREE.Vector3;
  readonly sunGlow: THREE.Color;
  readonly forestCover: ForestCover;
  readonly delta: number;
}
