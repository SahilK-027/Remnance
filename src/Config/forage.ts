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
  float: {
    draft: 0.14, // the bottom of a floating coconut sits under the surface
    plunge: 0.4, // share of its fall speed kept as it hits the water
    lift: 30, // pull back up to the surface
    drag: 3.2,
    bob: 0.025,
    bobRate: 1.7,
    rock: 0.14,
    splash: { size: [0.3, 0.6], speed: [3, 12] }, // from a short and a long fall
    ring: { every: 2.6, radius: 0.16, speed: 0.3, width: 0.05, life: 1.8 },
  },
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
