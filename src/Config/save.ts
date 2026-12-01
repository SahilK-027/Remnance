import type { SaveData } from '../Types/save';

export const SAVE_VERSION = 1; // raise when a section changes shape

export const SAVE_DEFAULTS = {
  settings: { pauseOnBlur: true },
  time: null,
} as const satisfies SaveData;
