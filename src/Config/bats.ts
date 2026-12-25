import type { BatsConfig } from '../Types/bats';

export const BAT_STATE = {
  fly: 0,
  fall: 1,
  dead: 2,
  gone: 3,
} as const;

export const SWARM_STATE = {
  roost: 0,
  attack: 1,
  wiped: 2,
} as const;

export const PACK_PHASE = {
  gather: 0, // flying to the hold point in front of Inyo
  hold: 1, // hanging there, the shot window
  windup: 2,
  charge: 3,
} as const;

export const BATS = {
  length: 1,
  streaming: { activeRadius: 110, activeMargin: 15 },
  roostHeight: { min: 5, range: 4 },
  roostRadius: { min: 3, range: 5 },
  roostSpeed: 3.2,
  flapRate: { roost: 1, chase: 1.6, dive: 2.2 },
  aggroRadius: { day: 24, night: 30 },
  aggroHeight: 25,
  leashRadius: 45,
  loseRadius: 30,
  chaseSpeed: 7.5,
  diveSpeed: 8,
  diveEvery: { min: 2.2, range: 1.4 },
  firstDive: 2.6,
  diveWindup: 0.7,
  chargeTime: 2,
  biteCooldown: 3,
  biteRadius: 0.75,
  biteBand: { below: -0.3, above: 2 },
  bitesToKill: 3,
  biteHeight: 1.2,
  turnRate: 6,
  separation: 0.5,
  separationPush: 6,
  pack: {
    radius: 1.8,
    holdDistance: 10,
    holdHeight: 2.8,
    windupRise: 1.2,
    windupBack: 1.5,
    overshoot: 4,
    gatherReach: 1.5,
    gatherPull: 1.5, // speed per metre to the hold point while gathering
    holdPull: 3, // speed per metre while holding
    sway: 1.3,
    swaySpeed: 0.8,
    chargeTighten: 0.7,
    slotPull: 4, // speed per metre to a bat's slot
    groundClearance: 1,
  },
  roostFlyHome: 20,
  roostPull: 1.5, // speed per metre to the loop point
  groundClearance: 0.5,
  hitRadius: 0.5,
  bladeRadius: 0.35, // the sword has to come closer than an arrow
  groupShare: 0.5, // of a full swarm one Lightning or Poison arrow kills, rounded up
  hitsToKill: 2, // cuts, a spin counts as two
  knock: { speed: 7, lift: 1.5 }, // how a cut that does not kill throws it back
  cutBurstScale: 0.4,
  chainSpeed: 22,
  chainBurstScale: 0.55,
  lightning: { hopTime: 0.11, burstScale: 0.85, trailTime: 0.5 },
  poison: {
    sickTime: { min: 0.5, range: 0.5 },
    cloudMinRadius: 1.5,
    cloudMaxRadius: 4,
    cloudMargin: 0.8,
    dropBurstScale: 0.45,
    trailTime: 1.6,
  },
  trailEvery: { sick: 0.07, fall: 0.06 },
  fallGravity: 14,
  fallDrag: 1.5,
  fallPitch: 0.6,
  corpseSlideSlope: 0.45,
  corpseSlideSpeed: 6,
  corpseSlideMax: 8,
  corpseRestPitch: 0.6,
  corpseClearance: 0.03,
  floatBob: { height: 0.03, rate: 1.2 },
  corpseTime: 120,
  corpseGlintEvery: 0.7,
  corpseGlintRadius: 45,
  corpseGlintLift: 0.35,
  variety: {
    glideEvery: { min: 2.5, range: 3.5 },
    glideTime: { min: 0.5, range: 0.9 },
  },
  respawnTime: 180,
  respawnMinDistance: 35,
  refillRetry: 1,
  collectRadius: 2.5,
  maxDelta: 0.1,
  look: {
    variants: [
      { body: 0x33241c, membrane: 0x9a765e },
      { body: 0x2a2226, membrane: 0x7e6668 },
      { body: 0x3d2a1a, membrane: 0xa8805a },
    ],
    veinColor: 0x5fe6c8,
    eyeColor: 0xff4a26,
    eye: { day: 1.4, night: 6 }, // emissive strength of the eye texels
    eyeSprite: { day: 0.8, night: 3.5 },
    eyeSpriteSize: 0.1, // m tall, twice as wide
    eyeOffset: { forward: 0.07, up: 0.02 },
    veinNight: 0,
    rimDay: 0x5a4a44,
    rimNight: 0x3a4660,
    outline: 0x140d12,
    outlineWidth: 0.012,
  },
} as const satisfies BatsConfig;
