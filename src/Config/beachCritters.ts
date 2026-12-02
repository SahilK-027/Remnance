import type { BeachCrittersConfig } from '../Types/beachCritters';

export const CRITTER_STATE = {
  idle: 0,
  walk: 1,
  flee: 2,
  hide: 3, // crab digging into the sand
  gone: 4, // dug in, dived or collected, hidden until it respawns
  dying: 5, // rolling over
  dead: 6, // lying there, Inyo can collect it
} as const;

export const BEACH_CRITTERS = {
  streaming: {
    activeRadius: 70,
    activeMargin: 10,
    animationRadius: 30,
  },
  respawnTime: 120,
  respawnMinDistance: 45,
  deathTime: 0.4,
  corpseTime: 120,
  collectRadius: 2.5,
  alarmRadius: 8,
  crab: {
    size: 0.32, // m leg span
    minRoughness: 0.55, // a little wet shell sheen
    hitRadius: 0.17,
    arrowSeatDepth: 0,
    deathRoll: Math.PI, // onto its back
    spread: 3,
    wanderRadius: 5,
    wanderMin: 1,
    arrive: 0.2,
    wanderRetry: 1,
    minAboveWater: 0.1, // wet sand at the waterline is fine
    maxAboveWater: 1.8,
    maxSlope: 0.35,
    idleTime: { min: 1.5, range: 3.5 },
    wanderSpeed: 0.45,
    fleeSpeed: 2.6,
    acceleration: 10,
    turnRate: 5,
    animationSpeed: 0.3,
    maxAnimationRate: 3,
    fearRadius: { still: 1.8, walk: 3.5, sprint: 6 },
    headBones: /^Eye/i,
    fleeTime: { min: 0.8, range: 0.8 },
    hideTime: 0.5,
    hideDepth: 0.25,
  },
  turtle: {
    size: 0.8, // m nose to tail
    minRoughness: 0.9,
    hitRadius: 0.3,
    arrowSeatDepth: 0.04,
    deathRoll: 0.35, // slumps onto one side
    spread: 1,
    wanderRadius: 7,
    wanderMin: 2,
    arrive: 0.3,
    wanderRetry: 2,
    minAboveWater: 0.2,
    maxAboveWater: 1.5, // near the waterline
    maxSlope: 0.3,
    idleTime: { min: 5, range: 9 },
    wanderSpeed: 0.18,
    fleeSpeed: 0.45,
    acceleration: 0.6,
    turnRate: 0.9,
    animationSpeed: 0.15,
    maxAnimationRate: 3,
    fearRadius: { still: 2.5, walk: 4, sprint: 7 },
    headBones: /^head/i,
    diveDepth: 0.6,
  },
} as const satisfies BeachCrittersConfig;
