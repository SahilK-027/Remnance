import type { DayPresetConfig } from './dayNight';

export interface BloodMoonConfig {
  readonly atmosphere: DayPresetConfig;
  readonly moon: {
    readonly color: number;
    readonly glowColor: number;
    readonly glowSize: number;
    readonly glowIntensity: number;
  };
  readonly clouds: {
    readonly coverage: number; // 0 to 1, multiplies the season's cover
  };
  readonly water: {
    readonly glitterColor: number;
    readonly glitterIntensity: number; // 0 to 1, multiplies the moon glitter
    readonly reflection: number; // 0 to 1, multiplies the mirror strength
  };
}

export interface AuroraConfig {
  readonly intensity: number;
  readonly speed: number;
  readonly timeRate: number;
  readonly fadeIn: number;
  readonly fadeOut: number;
}

export interface CelestialEvents {
  warning: { readonly message: string };
  start: undefined;
  end: undefined;
}

export interface SkyCelestial {
  readonly moonNight: number; // 0 full moon, counting through the 8 phases
  readonly bloodMoon: boolean;
  readonly bloodStars: boolean; // stars held full until their dawn fade
  readonly aurora: number; // 0 to 1 brightness
}
