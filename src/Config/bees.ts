import type { BeesConfig } from '../Types/bees';

export const BEE_STATE = {
  home: 0,
  chase: 1,
  retreat: 2,
  falling: 3,
  gone: 4,
} as const;

export const HIVE_STATE = {
  hanging: 0,
  falling: 1,
  landed: 2,
  broken: 3,
} as const;

export const HIVE_MOOD = { calm: 0, alert: 1, angry: 2 } as const;

export const BEES = {
  perHive: 10,
  activeRadius: 70,
  alertRadius: 8, // they notice her, but stay at the hive
  attackRadius: 6, // the whole swarm charges at once
  chaseSpeed: 6.5,
  homeSpeed: 2.2,
  acceleration: 16,
  turnRate: 10,
  stingDamage: 0.25, // hearts
  stingCooldown: 0.8,
  stingReach: 0.55,
  chestHeight: 1.1,
  retreatTime: 2,
  retreatDistance: 1.5,
  giveUpTime: 25,
  giveUpDistance: 35,
  swimHover: 1.5,
  safeGiveUpRate: 3, // give-up clock speed while she swims, sails or glides
  orbit: {
    radiusMin: 0.5,
    radiusMax: 1.4,
    heightMin: -0.4,
    heightMax: 0.5,
    speedMin: 0.8,
    speedMax: 1.7,
  },
  chaseSpread: 0.5,
  jitter: 0.2,
  jitterRate: 7,
  arrowKills: { basic: 2, lightning: 5, fire: 10, poison: 5 }, // bees one arrow kills, the hit one included
  bodyRadius: 0.15,
  hitsToKill: 2, // cuts, a spin counts as two
  knock: { speed: 6, lift: 1 }, // how a cut that does not kill throws it back
  scale: 0.12, // model units to m
  wingHinge: 0.16, // model units
  flapAngle: 0.9,
  lift: 0.35, // share of its own colour added as glow, keeps shaded sides bright
  flapFrequency: 55,
  gravity: 9.8,
  deadLinger: 4,
  groundClearance: 0.3,
  hive: {
    scale: 0.4, // model units to m
    centre: 0.55, // model units above the origin, hit sphere centre
    hitRadius: 0.3,
    landRadius: 0.45, // from the trunk to its middle, so its name tag clears the bark too
    bottom: 0.19, // model units below the origin
    top: 1, // model units above the origin, tip of the twig
    regrowTime: 900,
    regrowDistance: 40,
  },
  honey: {
    bonusChance: 0.25,
    pickupRadius: 1.8,
    pickupHeight: 2,
  },
} as const satisfies BeesConfig;
