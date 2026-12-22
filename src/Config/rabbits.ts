import type { RabbitsConfig } from '../Types/rabbits';

export const RABBIT_STATE = {
  graze: 0,
  wander: 1,
  flee: 2,
  dying: 3,
  dead: 4,
  gone: 5,
} as const;

export const RABBITS = {
  length: 0.5,
  roughness: 0.92,
  minAboveWater: 1.2,
  maxSlope: 0.35,
  cliffSlope: 0.8,
  coastMargin: 20,
  borderMargin: 6,
  homeRadius: 7,
  leashRadius: 40,
  streaming: {
    activeRadius: 90,
    activeMargin: 15,
    animationRadius: 40,
  },
  grazeTime: { min: 3, range: 5 },
  wanderSpeed: 0.9,
  fleeSpeed: 3.8, // m/s, Inyo walks 4
  hopRate: { wander: 1, flee: 1.7 },
  turnRate: 5,
  fearRadius: { still: 3.5, walk: 6, sprint: 11 },
  startle: { min: 0.4, range: 0.5 },
  calmRadius: 15,
  calmDelay: 1,
  alarmTime: 1.5,
  zigzagRate: 7,
  zigzagAngle: 0.45,
  hitRadius: 0.24,
  arrowSeatDepth: 0.02,
  deathTime: 0.35,
  corpseTime: 120,
  respawnTime: 90,
  respawnMinDistance: 60,
  collectRadius: 2.5,
  whiteShare: 0.25,
  winterWhiteShare: 0.8,
} as const satisfies RabbitsConfig;
