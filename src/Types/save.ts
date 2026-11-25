export interface SettingsSave {
  readonly pauseOnBlur: boolean;
}

export interface SaveData {
  readonly settings: SettingsSave;
}

export type SaveSection = keyof SaveData;

export interface SaveFile {
  readonly version: number;
  readonly data: Partial<SaveData>;
}
