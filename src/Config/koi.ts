import type { KoiConfig } from '../Types/koi';

export const KOI_STATE = {
  alive: 0,
  dying: 1,
  floating: 2,
  sinking: 3, // left too long, sinks and shrinks away
  gone: 4,
  carried: 5,
} as const;

export const KOI = {
  activeRadius: 80,
  swimSpeed: 1.25,
  swimDepth: -1.5,
  bobHeight: 0.1,
  bobRate: 1.5,
  bedClearance: 0.12,
  surfaceClearance: 0.05,
  lookAhead: 8,
  probeEvery: 6,
  maxSlope: 0.2,
  turnSpeed: 2.4,
  minSwimDepth: 0.5,
  escapeTime: 1.2,
  wanderRadius: 40,
  wanderReturnBias: 0.65,
  fleeRadius: 8,
  fearSpeed: 8,
  fearRate: 6,
  predator: { radius: 4.5, fearSpeed: 3 }, // Shio swimming: m, swim speed multiplier at full fear, slow enough for him to run one down
  restLift: 0.06,
  carriedLinger: 30,
  swish: { frequency: 5, amplitude: 1, speed: 5 }, // tail wave along the body
  hitRadius: 0.22,
  riseTime: 1.5,
  floatTime: 120,
  sinkTime: 2.5,
  floatOffset: 0.02,
  floatBob: { height: 0.03, rate: 1.2 },
  thrashTime: 2.5,
  thrash: { roll: 0.9, rate: 28, swish: 3 }, // rad, rad/s, tail swish multiplier while flopping
  collectRadius: 3,
  dissolveHeight: 0.35,
  tints: ['#ffffff', '#ff999a', '#ffaa77', '#ffdd44', '#ddaa33'], // multiply the palette texture, one per baked variant
} as const satisfies KoiConfig;
