import type { HeronsConfig } from '../Types/herons';

export const HERON_STATE = {
  idle: 0,
  walk: 1,
  drink: 2,
  alert: 3,
  takeoff: 4,
  fly: 5,
  land: 6,
  dying: 7,
  dead: 8,
  gone: 9,
} as const;

export const HERONS = {
  length: 1.4,
  seed: 0x4e7a11,
  sites: {
    step: 4,
    innerRadius: 385,
    shoreMin: 0.05,
    shoreMax: 0.9,
    waterDepth: 0.3,
    maxSlope: 0.25,
    minShoreCells: 14,
    roomRadius: 12,
    steepSlope: 0.6,
    borderMargin: 18,
    koiReach: 40,
    spacing: 60,
    count: 24,
  },
  flocks: { koi: 5, other: 5 },
  flockSize: { min: 3, range: 3 },
  spread: 7,
  roam: 14,
  borderMargin: 8,
  personalSpace: 1.2,
  streaming: { activeRadius: 130, activeMargin: 20, animationRadius: 50 },
  ground: {
    wadeDepth: 0.25,
    bankHeight: 1.2,
    drinkHeight: 0.12,
  },
  idleTime: { min: 5, range: 10 },
  walkChance: 0.45,
  drinkChance: 0.3,
  soloChance: 0.12,
  callChance: 0.08,
  callGap: { min: 14, range: 16 },
  solo: { reach: { min: 10, range: 14 }, height: 4, speed: 6 },
  reaction: { min: 0.15, range: 0.9 },
  wariness: { min: 0.7, range: 0.5 }, // × alert radius per bird, so the flock notices her one by one
  calmRate: 0.5,
  rateSpread: 0.12,
  walkSpeed: 0.53,
  walkReach: 4,
  turnRate: 1.6,
  alertRadius: { still: 11, walk: 20, sprint: 38 },
  fleeRadius: { still: 5.5, walk: 12, sprint: 24 },
  calmTime: 4,
  takeoffDelay: { min: 0.25, range: 0.45 },
  takeoffHeed: 0.5,
  haste: { min: 1.3, range: 0.6 },
  stay: { min: 70, range: 110 },
  hopRange: { min: 50, max: 260 },
  takeoff: {
    liftAt: 0.37, // time into land_to_fly the feet leave the ground
    climb: 4,
    speed: 5,
  },
  flight: {
    speed: 9,
    speedSpread: 1.3,
    height: 12,
    heightSpread: 3.5,
    veer: 0.7,
    turnRate: 1.1,
    bank: 0.35, // rad of roll per rad/s of turn
    glideDistance: 45,
    approachSpeed: 4,
    approachHeight: 2.5,
  },
  landing: { touchdown: 1.23 }, // time into fly_to_land the feet are down
  fade: 0.3,
  hitRadius: 0.3,
  neckRadius: 0.09, // around each neck bone and the head, the beak and crest stay a miss
  bladeRadius: 0.2, // the sword has to come closer than an arrow
  hitsToKill: 2, // Wind arrows, anything else kills with one
  arrowSeatDepth: 0.02,
  gravity: 9.8,
  floatDepth: 0.32, // the dead pose holds its body 0.2 to 0.54 over its feet, this sets it half in the water
  snowRise: 0.3, // speed a bird shot standing in snow comes up to lie on it
  plunge: {
    after: 0.7, // time into the death clip a standing bird's body is down
    depth: 0.2,
    sink: 2.4,
    rate: 6,
    speed: 7, // fall that plunges it in full
  },
  bob: { height: 0.012, rate: 1.9 },
  splash: {
    size: [0.9, 2], // from a standing bird to a full plunge
    look: { crown: 1, drops: 1.1 },
    rings: [0.5, 1],
    ring: { radius: 0.4, speed: 0.5, width: 0.022, life: 1.4 },
  },
  corpseTime: 120,
  respawnTime: 90,
  respawnMinDistance: 60,
  collectRadius: 2.5,
  tint: {
    morphs: [
      { color: '#8a929c', flatten: 0, weight: 4 },
      { color: '#4c5468', flatten: 0, weight: 2.5 }, // slate, tricolour adult
      { color: '#8a5a40', flatten: 0.2, weight: 1.5 }, // rufous, tricolour young
      { color: '#ecebe4', flatten: 0.75, weight: 1.5 }, // white, great egret
    ],
    value: 0.12, // ± per bird brightness on top of its morph
    plumageLuma: 0.25, // average linear brightness of the texture's feathers
    plumageSaturation: [0.18, 0.35], // feathers fully recoloured below, beak and legs kept above
  },
} as const satisfies HeronsConfig;
