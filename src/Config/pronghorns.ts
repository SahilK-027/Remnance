import type { PronghornsConfig } from '../Types/pronghorns';

export const PRONGHORN_STATE = {
  graze: 0,
  walk: 1, // catching up with its place in the herd
  rest: 2, // lying down, lying or standing up
  alert: 3, // head up facing the threat, the shot window
  flee: 4,
  dying: 5,
  dead: 6, // lying there, Inyo can collect it
  gone: 7, // hidden until it respawns at the herd's home
} as const;

export const PRONGHORN_ROLE = { buck: 0, doe: 1, fawn: 2 } as const;

export const REST_PHASE = { down: 0, lying: 1, up: 2 } as const;

export const PRONGHORNS = {
  length: 1.9, // m nose to tail of an adult
  fawnScale: 0.6,
  roughness: 0.9,
  minAboveWater: 1.2, // m of ground above the water level
  maxSlope: 0.45, // rise per run
  cliffSlope: 0.6, // rise per run no step or flee path crosses
  coastMargin: 20, // m inland of the beach ring
  borderMargin: 8, // m from a region border a graze or home spot keeps
  stepBorderMargin: 4, // m from a region border no step, shove or flee path crosses
  roamRadius: 40, // m around the home the herd drifts in
  leashRadius: 120, // m from home past which a flee heading scores worse
  streaming: {
    activeRadius: 160,
    activeMargin: 20,
    animationRadius: 60,
  },
  drift: { speed: 0.12, time: { min: 12, range: 14 } }, // m/s of the herd centre, s per drift target
  spacing: {
    buck: { min: 6, range: 4 }, // m from the herd centre, on its edge
    doe: { min: 2, range: 4 },
    fawn: { min: 0.8, range: 1.2 }, // m from its mother
  },
  slotTime: { min: 15, range: 20 }, // s before an animal picks a new place in the herd
  walkSpeed: 1.1, // m/s
  trotSpeed: 3.5, // m/s
  trotGap: 10, // m behind its place that makes it trot
  arrive: 1.2, // m from its place that counts as there
  grazeTime: { min: 4, range: 8 }, // s on one clip before choosing again
  lookChance: 0.35, // of a graze choice that is a look round instead
  lookoutTime: { min: 20, range: 20 }, // s one adult keeps watch
  lookoutReach: 1.3, // times the fear distance the lookout notices Inyo
  watchShare: 1.9, // times the fear distance inside which the herd stops grazing and watches Inyo
  glance: { stare: { min: 1.5, range: 2 }, away: { min: 4, range: 8 } }, // s a watcher stares at Inyo, s it grazes or looks round between stares
  panicLevel: 1.3, // Inyo's pace (1 walking, 2 sprinting) that makes a herd bolt instead of trotting off
  rest: {
    every: { min: 90, range: 120 }, // s between rests
    length: { min: 30, range: 40 }, // s the herd rests
    share: 0.6, // of the herd that lies down
  },
  night: { start: 20.5, end: 5.5, share: 0.9, wake: { min: 2, range: 25 } }, // hours, share lying down, s after dawn before rising
  react: {
    watch: { min: 0.2, range: 1.8 }, // s before an animal lifts its head to watch
    alarm: { min: 0, range: 0.6 }, // s before it freezes heads up
    rest: { min: 0, range: 10 }, // s before it lies down or gets up
  },
  fearRadius: { still: 6, walk: 9, sprint: 22 },
  alertTime: { min: 0.8, range: 0.8 }, // s heads up before moving off
  fleeSpeed: 9, // m/s bolting, a little over Inyo's 7 m/s sprint
  trotAwaySpeed: 4.5, // m/s moving off from a walking Inyo
  woundedShare: 0.6, // of the flee speed a wounded animal runs at
  fleeDistance: { calm: 35, panic: 80 }, // m to the herd's flee point
  fleeHeadings: 9,
  fleeSpread: 2, // rad each side of straight away
  calmRadius: { calm: 26, panic: 60 }, // m from Inyo where a fleeing herd settles
  calmDelay: 2, // s past the calm radius before it grazes again
  turn: { turnRate: 2.5, turnGain: 2.5, turnAccel: 5, headingSmooth: 0.3 },
  fleeTurnScale: 1.5, // of the turn rate while fleeing
  pivotMin: 1, // rad off its heading a standing animal steps round for, less turns only the head
  separation: 1.7, // m two adults keep between them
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
  hitRadius: 0.42, // m round the pelvis and the chest of an adult
  arrowSeatDepth: 0.14, // m the tip sinks past the hide
  hitsToKill: 2, // a poison arrow kills with one
  heal: { bleed: 40, recover: 300 }, // s after the last arrow the bleeding stops, s until it is whole again
  fleeWeave: { angle: 0.28, rate: 1.6, wounded: 1.6 }, // rad swing either side, rad/s, times the swing when wounded
  limp: { stride: 1.6, depth: 0.35, roll: 0.07 }, // m per stride, share of the step lost on the bad leg, rad the hips roll
  corpseTime: 120, // s the body stays collectable
  respawnTime: 180, // s hidden before it comes back
  respawnMinDistance: 90, // m Inyo keeps from the home for a respawn
  collectRadius: 3,
  crossfade: 0.3, // s between clips
} as const satisfies PronghornsConfig;
