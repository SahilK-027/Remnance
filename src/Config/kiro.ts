import type { KiroConfig } from '../Types/kiro';

export const KIRO = {
  slotBack: 0.6,
  slotSide: 2.1,
  headingFollow: 3,
  startDistance: 1.1,
  stopDistance: 0.8,
  nearDistance: 3.6,
  startSpeed: 0.8,
  catchUp: 1.8,
  boost: 10,
  maxSpeed: 13.2, // Inyo sprints about 8
  teleportFar: 32,
  farPatience: 6,
  teleportMax: 95,
  lostTime: 3,
  apart: { height: 3, time: 5 }, // above or below her with no straight way, for so long before he warps
  cutOffTime: 1,
  lookAt: { min: 4, range: 4 },
  lieAfter: 30,
  sprintAbove: 5,
  sprintBurst: 1.2,
  run: {
    clipSpeed: 3.9, // the speed at which one bound takes a second, lower for quicker legs
    scale: { min: 0.8, max: 2.3 },
  },
  trotTop: 1.6,
  runBehind: 6,
  runUntil: 2.5,
  gaitUp: 0.3,
  gaitDown: 0.8,
  pivotFrom: 1.3,
  pivotRate: 2.3,
  pivotAccel: 7,
  turnWalk: 0.95, // about a 0.4 m circle at the full pivot rate
  howl: {
    chance: 0.4,
    after: { min: 3, range: 5 },
    gap: 45,
    dayGap: 300,
    restGap: 120, // since the last howl, before he gets up from lying down at night to howl
  },
  getUpSpeed: 2.8, // GetUp is 4.3 s at 1
  appearRadius: 70,
  watchRadius: 55,
  watchPivot: 0.9,
  hp: 3,
  hitImmune: 0.9,
  regenDelay: 8,
  regenEvery: 6,
  wornTime: 30,
  guard: {
    near: 6, // an enemy may come to Inyo or to him
    charging: 8, // of Inyo, for a wolf already on its way to bite
    leash: 12, // of Inyo, he goes no farther after one
    cooldown: 2,
    shove: 3, // speed a Bonkie is pushed back at
  },
  defend: {
    ring: 4.5,
    circleTime: { min: 1, range: 1.2 },
    circleSpeed: 4,
    runSpeed: 10.5,
    lungeFrom: 3.2,
    windupSpeed: 1.7,
    reach: 1.35,
    lock: 0.25,
    pinGap: 0.35,
  },
  hunt: {
    range: 35, // from Inyo, with the bow out
    nearRange: 16, // from Inyo, without the bow
    leash: 50,
    aimCone: 0.1,
    scanEvery: 0.25,
    speed: 10.5,
    catch: 1.4,
    fear: 10,
    giveUp: 14,
    lostTime: 2,
    dropAt: 2.6,
    carrySpeed: 7.5,
    carryRun: 14,
    carryHeight: 0.62,
    after: 1.6,
    mark: {
      markSize: 0.045,
      markLift: { rabbit: 0.55, crab: 0.4, turtle: 0.6, deer: 2.1 },
      bob: { height: 0.08, speed: 0.7 },
      pulse: { size: 0.12, speed: 1.25 },
    },
  },
  errands: {
    every: { min: 5, range: 5 },
    range: { min: 2.2, range: 2 },
    sniffTime: { min: 2, range: 1.5 },
    preyLook: 35,
    lookTime: { min: 3, range: 2 },
  },
  band: { roughness: 0.85 },
  shore: { slotSnap: 3, herSnap: 10 },
  herStand: 3,
  minIsland: 50, // cells, smaller patches of walkable ground are pockets he never stands in
  cross: {
    max: 14,
    minAboveWater: 0.4,
    maxSlope: 1.05,
    borderStrip: 3,
    trotScale: 1.15,
    turnRate: 4,
  },
  tameRadius: 3.2,
  tameHeight: 2.5,
} as const satisfies KiroConfig;
