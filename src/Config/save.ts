import type { SaveData } from '../Types/save';

export const SAVE_VERSION = 1; // raise when a section changes shape

export const SAVE_DEFAULTS = {
  settings: {
    pauseOnBlur: true,
    lessons: true,
    quality: 'auto',
    measuredQuality: null,
    foliage: 'auto',
  },
  time: null,
  boat: null,
  hunts: {},
  kiro: null,
  forage: null,
  pets: { isTorchOn: true },
  loadout: null,
  regions: null,
  player: null,
  chests: { opened: [] },
  lessons: { seen: [] },
} as const satisfies SaveData;
