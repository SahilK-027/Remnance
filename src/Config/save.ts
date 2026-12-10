import type { SaveData } from '../Types/save';
import { AUDIO_DEFAULTS } from './systemMenu';

export const SAVE_VERSION = 1; // raise when a section changes shape

export const SAVE_DEFAULTS = {
  settings: {
    pauseOnBlur: true,
    lessons: true,
    qualityPicked: false,
    introSeen: false,
    endingSeen: false,
    quality: 'auto',
    measuredQuality: null,
    foliage: 'auto',
    audio: AUDIO_DEFAULTS,
    minimap: 'rotate',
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
  lessons: { seen: [], isWolfWarned: false },
  travel: { total: 0, onFoot: 0, swum: 0 },
  achievements: null,
  regionCards: { seen: [] },
  shrineKeys: { found: [], routesSeen: [] },
  objective: { pinnedKey: null },
  markers: { pins: [] },
  trail: { points: [] },
  inventory: { food: {}, dishes: [], known: [] },
} as const satisfies SaveData;
