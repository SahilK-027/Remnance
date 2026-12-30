import type { DayPresetConfig } from './dayNight';

export interface BloodMoonConfig {
  readonly atmosphere: DayPresetConfig;
  readonly moon: {
    readonly brightness: number;
    readonly color: number;
    readonly glowColor: number;
    readonly glowSize: number;
    readonly glowIntensity: number;
  };
  readonly clouds: {
    readonly discShare: number;
    readonly coverage: number;
  };
  readonly water: {
    readonly glitterColor: number;
    readonly glitterIntensity: number; // 0 to 1, multiplies the moon glitter
    readonly reflection: number;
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
  readonly bloodStars: boolean;
  readonly aurora: number; // 0 to 1 brightness
}
