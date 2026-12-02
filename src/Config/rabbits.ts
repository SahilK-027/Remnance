import type { RabbitsConfig } from '../Types/rabbits';

export const RABBIT_STATE = {
  graze: 0,
  wander: 1,
  flee: 2,
  dying: 3, // tipping onto its side
  dead: 4, // lying there, Inyo can collect it
  gone: 5, // hidden until it respawns at its burrow
} as const;

export const RABBITS = {
  length: 0.5, // m nose to tail
  roughness: 0.92,
  minAboveWater: 1.2, // m of ground above the water level a rabbit stands on
  maxSlope: 0.35, // rise per run
  cliffSlope: 0.8, // rise per run no step crosses
  coastMargin: 20, // m inland of the beach ring
  borderMargin: 6, // m from a region border
  homeRadius: 7, // m around the burrow a grazing rabbit picks spots in
  leashRadius: 40, // m from the burrow past which a flee target scores worse
  streaming: {
    activeRadius: 90,
    activeMargin: 15,
    animationRadius: 40,
  },
  grazeTime: { min: 3, range: 5 }, // s between hops
  wanderSpeed: 0.9, // m/s
  fleeSpeed: 3.8, // m/s, Inyo walks 4
  hopRate: { wander: 1, flee: 1.7 }, // hop clip speed
  turnRate: 5, // rad/s, doubled while fleeing
  fearRadius: { still: 3.5, walk: 6, sprint: 11 },
  startle: { min: 0.4, range: 0.5 }, // s frozen before bolting, the shot window
  calmRadius: 15, // m from Inyo where a fleeing rabbit settles
  calmDelay: 1, // s past the calm radius before it grazes again
  alarmTime: 1.5, // s a bolting rabbit keeps its group running
  zigzagRate: 7, // rad/s of the flee weave
  zigzagAngle: 0.45, // rad
  hitRadius: 0.24, // m around the body centre
  arrowSeatDepth: 0.02, // m past the body centre
  deathTime: 0.35, // s to tip onto its side
  corpseTime: 120, // s the body stays collectable
  respawnTime: 90, // s hidden before it comes back
  respawnMinDistance: 60, // m Inyo keeps from the burrow for a respawn
  collectRadius: 2.5,
  whiteShare: 0.25, // of a group that gets the white coat
  winterWhiteShare: 0.8,
} as const satisfies RabbitsConfig;
