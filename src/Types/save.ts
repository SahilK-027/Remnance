import type { RainbowSave } from './weather';

export interface SettingsSave {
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
