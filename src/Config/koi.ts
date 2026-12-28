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
  restLift: 0.045,
  carriedLinger: 30,
  size: 1.5, // × the placed scale, hitbox included
  bodyLength: 0.35, // of the model at scale 1
  swish: { waves: 0.95, sway: 0.1, finLift: 0.05 }, // waves along the body, sway and lift in body lengths
  stride: 1.2, // body lengths swum per tail beat
  maxStroke: 30, // fastest tail beat, when fleeing
  glide: { rate: 0.8, sway: 0.4, speed: 0.2, lag: 0.9 }, // strong strokes, then coasting; the speed trails the strokes by lag
  meander: { rate: 0.35, turn: 0.35 },
  bend: { perTurn: 0.22, max: 0.6, rate: 5, bank: 0.35 }, // body curve per turn speed, roll as a share of the curve
  leap: {
    gap: { min: 14, range: 26 }, // between two leaps anywhere near
    nearest: 9, // to Inyo, closer ones swim away from her
    furthest: 45,
    calm: 0.05, // most fear it still leaps with
    rise: 1.1,
    air: 0.74,
    dive: 1.8,
    length: 1.05, // of the arc over the water
    roll: 0.5,
    stroke: 26,
    sway: 1.5,
    room: [0, 1.5, 3, 5], // ahead, checked for depth and lily pads
    minDepth: 1.9,
    lilyGap: 0.9,
    exit: { size: 0.6, crown: 0.9, drops: 0.7, carry: 0.7 },
    entry: { size: 0.95, crown: 1.15, drops: 1.1, carry: 0.4 },
    drips: [0.12, 0.21, 0.3, 0.39],
    drip: {
      drops: {
        count: 4,
        out: [0, 0.3],
        up: [-0.2, 0.5],
        size: [0.004, 0.009],
        ring: 0.05,
      },
      carry: 0.6,
    },
  },
  finRate: 2.2,
  hitRadius: 0.22,
  riseTime: 1.5,
  floatTime: 120,
  sinkTime: 2.5,
  floatOffset: 0.02,
  floatBob: { height: 0.03, rate: 1.2 },
  thrashTime: 2.5,
  thrash: { roll: 0.9, rate: 28, swish: 1.6, stroke: 22 }, // swish multiplies the tail sway while flopping
  collectRadius: 3,
  dissolveHeight: 0.35,
  coats: [
    { base: '#e9ecea', patch: '#e2412e', weight: 3 }, // Sanke, white and red
    { base: '#f3ede1', patch: '#f07a22', weight: 2.5 }, // white and orange
    { base: '#f3dc9c', patch: '#e5a41f', weight: 2 }, // Yamabuki, gold
    { base: '#eeede8', patch: '#23242b', weight: 1.5 }, // Shiro Utsuri, white and black
    { base: '#f39a4a', patch: '#e8701f', weight: 1.5 }, // Orenji Ogon, all orange
    { base: '#93a8bb', patch: '#cc5a30', weight: 1 }, // Asagi, blue grey and rust
    { base: '#f1f0ea', patch: '#f1f0ea', weight: 1 }, // Platinum, white
  ],
  coatTexture: { baseLuma: 0.59, patchLuma: 0.216, redness: [0.35, 0.7] }, // measured on the model's texture
} as const satisfies KoiConfig;
