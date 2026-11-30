import type * as THREE from 'three';

export type WindSeason = 'spring' | 'rain' | 'autumn' | 'winter';

export type DiurnalKey = readonly [number, number, number]; // hour, speed scale, gustiness scale

export interface WindSeasonProfile {
  readonly speed: number;
  readonly gust: number;
  readonly gustRate: number;
  readonly swing: number;
  readonly calmBias: number; // > 1 calms the off-peak hours, < 1 keeps the day windy
  readonly prevailing: number; // deg
  readonly veer: number; // deg
  readonly wander: number; // deg
}

export interface WindWeatherBoost {
  readonly speed: number;
  readonly gust: number;
  readonly turbulence: number;
}

export interface WindConfig {
  readonly baseSpeed: number; // 0 to 10 scale, sustained speed at the afternoon peak
  readonly baseAngle: number; // deg, direction in static mode
  readonly gustStrength: number;
  readonly gustFrequency: number; // gusts per real second, roughly
  readonly gustThreshold: number;
  readonly gustSpeedBoost: number;
  readonly gustSwing: number; // deg
  readonly lullDepth: number;
  readonly turbulence: number;
  readonly turbulenceMax: number; // deg
  readonly turbulenceRate: number;
  readonly dayVariation: number;
  readonly wanderPeriodHours: number;
  readonly veerPeakHour: number;
  readonly responseSeconds: number;
  readonly seasonBlendSeconds: number;
  readonly weatherBlendSeconds: number;
  readonly rain: WindWeatherBoost;
  readonly snow: WindWeatherBoost;
  readonly maxDelta: number; // s
  readonly diurnal: readonly DiurnalKey[];
  readonly seasons: Readonly<Record<WindSeason, WindSeasonProfile>>;
  readonly cloudSpeedCoupling: number; // 0 clouds ignore wind speed, 1 fully follow
  readonly timeWrap: number; // s, keeps sin() precise; a multiple of every sway wave
}

export interface WindParams {
  dynamic: boolean;
  baseSpeed: number;
  baseAngle: number; // deg
  gustStrength: number;
  gustFrequency: number;
  turbulence: number;
  multiplier: number;
}

export interface WindState {
  readonly direction: THREE.Vector2;
  readonly prevailingDirection: THREE.Vector2;
  readonly speed: number;
  readonly sustainedSpeed: number;
  readonly gust: number;
  readonly phase: number; // integral of speed over time
  readonly scroll: THREE.Vector2; // integral of direction times speed over time
}
