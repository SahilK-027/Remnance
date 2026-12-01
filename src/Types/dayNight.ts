import type * as THREE from 'three';

export type DayPhase = 'night' | 'dawn' | 'day' | 'dusk';

export interface DayPresetConfig {
  readonly skyColor: number;
  readonly horizonColor: number;
  readonly fogColor: number;
  readonly cloudsColor: number;
  readonly keyLightColor: number;
  readonly fillLightColor: number;
  readonly backLightColor: number;
  readonly keyLightIntensity: number;
  readonly fillLightIntensity: number;
  readonly backLightIntensity: number;
  readonly environmentIntensity: number;
  readonly fogScatterDensity: number;
  readonly fogExtinctionDensity: number;
  readonly fogScatterFalloff: number;
  readonly fogExtinctionFalloff: number;
  readonly fogStartDistance: number;
  readonly fogInscatterStrength: number;
  readonly fogCeiling: number;
  readonly fogCeilingFade: number;
  readonly mistColor: number;
}

export interface DayNightConfig {
  readonly realMinutesPerCycle: number;
  readonly startHour: number;
  readonly dawnStart: number;
  readonly dawnEnd: number;
  readonly dayStart: number;
  readonly duskStart: number;
  readonly duskEnd: number;
  readonly blendHours: number;
  readonly sunriseOffset: number;
  readonly sunsetOffset: number;
  readonly presets: Readonly<Record<DayPhase, DayPresetConfig>>;
}

export interface DayPreset {
  readonly skyColor: THREE.Color;
  readonly horizonColor: THREE.Color;
  readonly fogColor: THREE.Color;
  readonly cloudsColor: THREE.Color;
  readonly keyLightColor: THREE.Color;
  readonly fillLightColor: THREE.Color;
  readonly backLightColor: THREE.Color;
  keyLightIntensity: number;
  fillLightIntensity: number;
  backLightIntensity: number;
  environmentIntensity: number;
  fogScatterDensity: number;
  fogExtinctionDensity: number;
  fogScatterFalloff: number;
  fogExtinctionFalloff: number;
  fogStartDistance: number;
  fogInscatterStrength: number;
  fogCeiling: number;
  fogCeilingFade: number;
  readonly mistColor: THREE.Color;
}

export interface SunTiming {
  readonly sunrise: number; // h
  readonly sunset: number; // h
  readonly dawnStart: number; // h
  readonly duskEnd: number; // h
}
