import type { DayPhase, DayPresetConfig } from './dayNight';
import type { GroundCoverKindName } from './groundCover';

export type Season = 'spring' | 'rain' | 'autumn' | 'winter';

export interface CalendarConfig {
  readonly daysPerSeason: number;
  readonly fullMoonDay: number; // day of the season with the full moon
  readonly startDay: number;
  readonly seasons: readonly Season[];
}

export interface SeasonCloudsConfig {
  readonly coverage: number;
  readonly scale: number;
  readonly speed: number;
}

export interface SeasonGrassConfig {
  readonly height: number;
  readonly dry: number;
  readonly tint: number;
  readonly density: number;
  readonly tipBleach: number;
  readonly driftRusset: number;
  readonly snow: number;
  readonly groundMatch: number; // share the ground paint shifts toward the blade colour
  readonly darkColor: number;
  readonly lightColor: number;
}

export interface SeasonGroundCoverKind {
  readonly show: number;
  readonly stemColor?: number;
  readonly petalAColor?: number;
  readonly petalBColor?: number;
  readonly petalCColor?: number;
  readonly petalDColor?: number;
  readonly centerColor?: number;
}

export interface GrassPaint {
  readonly darkColor: number;
  readonly lightColor: number;
}

export interface SeasonTerrainConfig {
  readonly paintDarkColor: number;
  readonly paintLightColor: number;
  readonly dirtDampColor: number;
  readonly dirtDryColor: number;
  readonly dirtStrength: number;
  readonly underwaterShallowColor: number;
  readonly underwaterDeepColor: number;
}

export interface SeasonWaterConfig {
  readonly surfaceColor: number;
  readonly opacity: number;
}

export interface SeasonBushConfig {
  readonly shadowColor: number;
  readonly midColor: number;
  readonly highlightColor: number;
}

export interface SeasonMistConfig {
  readonly enabled: boolean;
  readonly opacity: number;
  readonly maxCount: number;
  readonly radius: number; // m
}

export interface SeasonConfig {
  readonly dayNight: Readonly<Record<DayPhase, Partial<DayPresetConfig>>>;
  readonly clouds: SeasonCloudsConfig;
  readonly grass: SeasonGrassConfig;
  readonly groundCover: Readonly<
    Record<GroundCoverKindName, SeasonGroundCoverKind>
  >;
  readonly terrain: SeasonTerrainConfig;
  readonly water: SeasonWaterConfig;
  readonly bush: SeasonBushConfig;
  readonly mist: Readonly<Record<DayPhase, SeasonMistConfig>>;
}

export interface SeasonsConfig {
  readonly groundMatchTone: number; // dark to light blade colour share the ground paint aims at
  readonly looks: Readonly<Record<Season, SeasonConfig>>;
}

export type SeasonLook = MutableDeep<
  Omit<SeasonConfig, 'dayNight'> & {
    readonly dayNight: Readonly<Record<DayPhase, DayPresetConfig>>;
  }
>;

type MutableDeep<T> = {
  -readonly [Key in keyof T]: T[Key] extends object
    ? MutableDeep<T[Key]>
    : T[Key];
};

export interface CalendarEvents {
  dayChanged: {
    readonly day: number;
    readonly season: Season;
    readonly year: number;
  };
  seasonChanged: { readonly from: Season; readonly to: Season };
  yearChanged: { readonly year: number };
  bloodMoonScheduled: undefined;
  auroraScheduled: undefined;
}

export interface SeasonEvents {
  transitionStart: { readonly from: Season; readonly to: Season };
  transitionComplete: { readonly season: Season };
  lookChanged: SeasonLook;
}
