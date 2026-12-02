import type { BeesConfig } from '../Types/bees';

export const BEE_STATE = {
  home: 0,
  scout: 1,
  chase: 2,
  retreat: 3,
  falling: 4,
  gone: 5,
} as const;

export const HIVE_STATE = {
  hanging: 0,
  falling: 1,
  landed: 2, // on the ground, Inyo can pick it up
  broken: 3, // picked up, hidden until it regrows
} as const;

export const HIVE_MOOD = { calm: 0, alert: 1, angry: 2 } as const;

export const BEES = {
  perHive: 10,
  activeRadius: 70, // m from Inyo inside which a hive's bees fly
  alertRadius: 8, // m, flat distance that sends scouts out
  attackRadius: 5, // m, flat distance that counts toward the attack
  attackDelay: 4, // s inside the attack radius before the swarm attacks
  chaseSpeed: 6.5, // m/s
  homeSpeed: 2.2, // m/s
  acceleration: 16, // m/s²
  turnRate: 10, // rad/s
  stingDamage: 0.25, // hearts
  stingCooldown: 0.8, // s between stings of all swarms together
  stingReach: 0.55, // m from Inyo's chest
  chestHeight: 1.1, // m above Inyo's feet
  retreatTime: 2, // s a bee backs off after a sting
  retreatDistance: 1.5, // m
  giveUpTime: 25, // s of attack before the swarm calms down
  giveUpDistance: 35, // m, flat distance from the hive that ends the attack
  swimHover: 1.5, // m above Inyo's chest while she swims
  swimGiveUpRate: 3, // give-up clock speed while she swims
  scoutCount: 3, // bees per hive that hover in front of Inyo
  scoutDistance: 1.4, // m in front of Inyo, toward the hive
  orbit: {
    radiusMin: 0.5, // m
    radiusMax: 1.4, // m
    heightMin: -0.4, // m around the hive centre
    heightMax: 0.5, // m
    speedMin: 0.8, // rad/s
    speedMax: 1.7, // rad/s
  },
  chaseSpread: 0.5, // m, ring of chase targets around Inyo
  jitter: 0.2, // m
  jitterRate: 7, // rad/s
  basicKills: 5, // bees one basic arrow kills, the hit one included
  bodyRadius: 0.15, // m, arrow hit sphere
  scale: 0.12, // model units to m
  wingHinge: 0.16, // model units
  flapAngle: 0.9, // rad
  lift: 0.35, // share of its own colour added as glow, keeps shaded sides bright
  flapFrequency: 55, // rad/s
  gravity: 9.8, // m/s²
  deadLinger: 4, // s from the kill until a dead bee is gone
  groundClearance: 0.3, // m
  hive: {
    scale: 0.4, // model units to m
    centre: 0.55, // model units above the origin, hit sphere centre
    hitRadius: 0.3, // m
    bottom: 0.19, // model units below the origin
    top: 1, // model units above the origin, tip of the twig
    regrowTime: 900, // s after it breaks or its bees die
    regrowDistance: 40, // m, Inyo stays this far for the regrow
  },
  honey: {
    bonusChance: 0.25, // chance a fallen hive gives a second honey
    pickupRadius: 1.8, // m
    pickupHeight: 2, // m
  },
} as const satisfies BeesConfig;
