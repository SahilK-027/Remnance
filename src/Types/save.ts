import type { FoliageChoice, QualityChoice, QualityTier } from './quality';
import type { RainbowSave } from './weather';

export interface QualitySave {
  readonly quality: QualityChoice;
  readonly measuredQuality: QualityTier | null; // where Auto settled in play, null when not on Auto
  readonly foliage: FoliageChoice;
}

export interface SettingsSave extends QualitySave {
  readonly pauseOnBlur: boolean;
}

export interface TimeSave {
  readonly hour: number;
  readonly dayCount: number;
  readonly day: number; // calendar day of the year, from 1
  readonly year: number; // from 1
  readonly lastBloodMoonDay: number;
  readonly rainbow: RainbowSave | null; // rainbows shown in the year it names
}

export interface SaveData {
  readonly settings: SettingsSave;
  readonly time: TimeSave | null; // null until the first write
}

export type SaveSection = keyof SaveData;

export interface SaveFile {
  readonly version: number;
  readonly data: Partial<SaveData>;
}
