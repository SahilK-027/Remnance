import type { DeerConfig } from '../Types/deer';

export const DEER_STATE = {
  graze: 0,
  walk: 1,
  rest: 2,
  alert: 3,
  flee: 4,
  dying: 5,
  dead: 6,
  gone: 7,
} as const;

export const DEER_ROLE = { stag: 0, doe: 1, fawn: 2 } as const;

export const REST_PHASE = { down: 0, lying: 1, up: 2 } as const;

export const DEER = {
  breeds: {
    stag: {
      length: 1.569, // nose to tail as modelled, so the body keeps its own size
      scale: 1.2,
      hitRadius: 0.6,
      speeds: { walk: 1.04, trot: 3.23, sprint: 9.59 }, // speed the hooves cover in each clip, before the scale
    },
    doe: {
      length: 1.394,
      scale: 1.1,
      hitRadius: 0.5,
      speeds: { walk: 0.87, trot: 2.69, sprint: 7.99 },
    },
  },
  fawnScale: 0.6, // times the doe's
  bones: {
    pelvis: /^RigPelvis$/,
    chest: /^RigChest$/,
    head: /^RigHead$/,
    leftSide: /^RigLFLeg1$/, // tells the left flank from the right
    rightSide: /^RigRFLeg1$/,
  },
  minAboveWater: 1.2, // where it grazes and rests
  stepAboveWater: 0, // where it still sets foot
  maxSlope: 0.6,
  cliffSlope: 0.84, // 40 deg, the steepest Inyo walks up
  coastMargin: 20,
  borderMargin: 8,
  stepBorderMargin: 4,
  roamRadius: 40,
  leashRadius: 120,
  streaming: {
    activeRadius: 160,
    activeMargin: 20,
    animationRadius: 60,
  },
  drift: { speed: 0.12, time: { min: 12, range: 14 } }, // the herd centre, time per drift target
  spacing: {
    stag: { min: 6, range: 4 },
    doe: { min: 2, range: 4 },
    fawn: { min: 0.8, range: 1.2 },
  },
  slotTime: { min: 9, range: 16 },
  grazeStep: { chance: 0.75, fan: 0.9, length: { min: 1.8, range: 2.6 } }, // a grazing deer mostly moves a few steps ahead, `fan` either side
  pace: { min: 0.93, range: 0.16 }, // each deer's own share of the usual speed
  trotGap: { adult: 12, fawn: 4 }, // from its place before it trots there
  arrive: 0.7,
  pause: { min: 0.5, range: 1.6 }, // time it stands after a walk before eating again
  gait: {
    standing: 0.12, // below which it stands still
    runFrom: 1.6,
    speedUp: { walk: 1.6, run: 11 },
    slowDown: { walk: 1.6, run: 4.5 },
    turnFirst: 0.8, // angle it turns on the spot before setting off
    whirl: 2.6, // times faster it turns to flee
    turnBrake: 0.6, // share of the speed lost when the way leads straight back
    turnScale: { walk: 0.42, run: 1.4 },
    minRate: 0.3,
    fade: 0.2,
    beats: {
      trot: [0.02, 0.31],
      sprint: [0.03, 0.33, 0.38, 0.55],
      leap: [0.72, 0.77, 0.94],
    }, // into each clip, where a hoof comes down
  },
  clear: { reach: 2.4, time: 0.25, most: 1.2 }, // round a deer others steer past, time of their speed added, angle they bend
  grazeTime: { min: 4, range: 8 },
  callGap: { min: 25, range: 35 }, // between the calls of a stag in a calm herd
  lookChance: 0.35, // of a graze choice that is a look round instead
  headDown: { graze: { from: 0.1, to: 8.7 }, alert: { to: 1.3 } }, // time into each clip the head is low, no other clip starts then
  sense: {
    startle: { from: 0.75, to: 1.6 },
    headUp: 1.45,
    every: { min: 25, range: 25 },
  }, // time into the alert clip: the short head snap, and where a standing deer joins
  lookoutTime: { min: 20, range: 20 },
  lookoutReach: 1.3, // times the fear distance the lookout notices Inyo
  watchShare: 1.9,
  glance: { stare: { min: 1.5, range: 2 }, away: { min: 4, range: 8 } }, // time a watcher stares at Inyo, and grazes or looks round between stares
  panicLevel: 1.3, // Inyo's pace (1 walking, 2 sprinting) that makes a herd bolt instead of trotting off
  rest: {
    every: { min: 90, range: 120 },
    length: { min: 30, range: 40 },
    share: 0.6,
  },
  night: { start: 20.5, end: 5.5, share: 0.9, wake: { min: 2, range: 25 } }, // hours, share lying down, time after dawn before rising
  react: {
    watch: { min: 0.1, range: 0.8 },
    alarm: { min: 0, range: 0.3 },
    startle: { min: 0, range: 0.35 },
    rest: { min: 0, range: 10 },
  },
  fearRadius: { still: 6, walk: 12, sprint: 26 },
  alertTime: { min: 0.2, range: 0.4 },
  fleeSpeed: 9,
  trotAwaySpeed: 4.5,
  woundedShare: 0.6, // of the flee speed a wounded animal runs at
  fleeDistance: { calm: 35, panic: 80 },
  fleeReach: 100, // round the herd searched for a way out
  fleeLead: 0.8, // share of the threat's distance to a spot a deer may run to get there first
  fleePass: 7, // distance it keeps from the threat when it has to run past
  drink: {
    every: { min: 60, range: 90 },
    retry: 60, // time before it looks again when no water is near
    stay: 60, // time the herd stays by the water before it drifts home
    share: 0.85, // of the herd that drinks
    reach: 70, // distance it walks for water
    bankHeight: 2.2, // above the water the herd gathers at
    bankReach: 14, // from there to the water's edge
    edge: 0.09, // above the water its feet stop
    dip: 0.06, // under water the ground is at its mouth
    muzzle: 0.85, // distance its mouth reaches ahead of its middle
    runUp: 2.5, // distance it walks straight at the water
    gap: 2.1, // between two drinking deer
    arrive: 0.25,
    sips: { min: 1, range: 1.99 }, // times the graze clip plays
  },
  tilt: { most: 0.7, ease: 6 }, // angle the body leans along a slope
  calmRadius: { calm: 26, panic: 60 },
  calmDelay: 2,
  turn: { turnRate: 2.5, turnGain: 2.5, turnAccel: 5, headingSmooth: 0.3 },
  pivotMin: 1,
  separation: 1.9,
  bend: {
    fullRate: 1,
    ease: 6,
    lookEase: 4,
    maxLook: 1.2,
    bones: [
      { bone: /^RigSpine2/, turn: 0.08, look: 0 },
      { bone: /^RigChest/, turn: 0.14, look: 0 },
      { bone: /^RigNeck1/, turn: 0.15, look: 0.25 },
      { bone: /^RigNeck2/, turn: 0.1, look: 0.25 },
      { bone: /^RigNeck3/, turn: 0.07, look: 0.2 },
      { bone: /^RigHead/, turn: 0.08, look: 0.3 },
      { bone: /^RigPelvis/, turn: -0.08, look: 0 },
      { bone: /^RigTail1/, turn: -0.1, look: 0 },
      { bone: /^RigTail2/, turn: -0.08, look: 0 },
    ],
  },
  bladeRadius: 0.26, // the sword has to come closer than an arrow
  arrowSeatDepth: 0.16,
  hitsToKill: 2, // a poison arrow kills with one, burning never takes the last
  heal: { bleed: 40, recover: 300 }, // time after the last arrow the bleeding stops, then until it is whole again
  leap: {
    every: { min: 2.5, range: 4 },
    height: 0.5, // distance the body rises, arrows still have to find it there
    fade: 0.08,
    phase: 0.12, // share of a stride from its start where a leap joins without a hitch
    maxTurn: 0.8, // it never leaps out of a sharp turn
  },
  fleeWeave: { angle: 0.28, rate: 1.6, wounded: 1.6 }, // swing either side, its speed, times the swing when wounded
  limp: { stride: 1.6, depth: 0.35, roll: 0.07 }, // stride length, share of the step lost on the bad leg, angle the hips roll
  corpseTime: 120,
  respawnTime: 180,
  respawnMinDistance: 90,
  collectRadius: 3,
  crossfade: 0.3,
  rouse: { from: 0.35, to: 2.3, rate: 2 }, // time of the stand up clip an alarmed deer uses, and how fast
  waryShare: 0.6, // of a herd that looks back once it stops running
} as const satisfies DeerConfig;
