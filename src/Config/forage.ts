import type { ForageConfig } from '../Types/forage';
import { CALENDAR } from './calendar';

export const FORAGE_KIND = {
  mushroom: 0,
  pineCone: 1,
  berries: 2,
} as const;

export const FORAGE_STATE = {
  ready: 0,
  falling: 1,
  gone: 2,
} as const;

export const FORAGE = {
  species: [
    'sparkcap',
    'starshroom',
    'duskcap',
    'embercap',
    'skydot',
    'hearthcap',
    'shellcap',
    'frostcap',
    'greencap',
    'lacecap',
    'hushbell',
    'goldcap',
    'sunfire',
  ], // baked species index → model name
  berries: ['red', 'blue', 'purple'], // baked berry index → model name
  scale: {
    mushroom: 0.38,
    pineCone: 0.35,
    berries: 0.2,
    apple: 0.19,
    coconut: 0.26,
    goldcap: 0.5,
  },
  lift: {
    mushroom: 0.02,
    pineCone: 0.12,
    berries: 0,
    apple: 0.06,
    coconut: 0.12,
  },
  respawn: {
    mushroom: 600, // s, wall clock, survives a reload
    pineCone: 480,
    berries: 720,
    apple: 900,
    coconut: 900,
  },
  activeRadius: 55,
  detailNear: 12,
  detailFar: 14,
  hideMargin: 10,
  cellSize: 32,
  scanEvery: 0.3,
  showBudget: 12,
  capacity: 320,
  glintRadius: 32,
  reach: 2.2,
  reachHeight: 2.5,
  hitRadius: {
    apple: 0.45,
    coconut: 0.32,
  },
  coconutLieTilt: Math.PI / 2 - 0.15,
  gravity: 14,
  fallSpin: 5,
  castShadow: true,
  goldcap: {
    respawnDays: CALENDAR.daysPerSeason * CALENDAR.seasons.length,
    pulse: 0.45,
    pulseRate: 2,
    glow: 0.32,
    glowColor: '#ffb31a',
    metalness: 0.7,
    moteCount: 28,
    moteColor: '#ffd25a',
    haloSize: 3.2,
    haloLift: 0.03,
    haloSegments: 10,
  },
} as const satisfies ForageConfig;
