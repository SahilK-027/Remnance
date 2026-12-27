import type { PlayerHairConfig } from '../Types/playerHair';

export const PLAYER_HAIR = {
  headBone: 'mixamorigHead',
  anchor: [0, -0.1, 0.09], // from the head bone to the front strands
  maxDelta: 0.05,
  stepTime: 1 / 240,
  jumpDistance: 2, // farther in one frame is a teleport, the hair ignores it
  velocityRate: 20,
  maxPull: 12,
  mid: {
    stiffness: 150,
    damping: 10,
    reach: 0.018,
    inward: 0.003, // the most a strand moves towards the cheek
    sag: 0.1, // length it swings on, a swung strand hangs shorter
  },
  tip: { stiffness: 72, damping: 6.4, reach: 0.05, inward: 0.007, sag: 0.2 },
  tipLead: 2.1, // a strand's tip rests this many times farther out than its middle
  drag: 0.21,
  pull: 0.34,
  weight: 2.94,
  gust: {
    waves: [
      { rate: 0.28, share: 0.45 },
      { rate: 0.55, share: 0.35 },
      { rate: 0.9, share: 0.25 },
      { rate: 1.7, share: 0.12 },
    ], // rate in Hz
    crossLag: 7.3,
    along: 0.42,
    across: 0.3,
    up: 0.1,
    forward: 0.12,
  },
  breeze: {
    perWind: 0.25,
    max: 2.5,
    steady: 0.28,
    along: 0.8,
    across: 0.4,
    up: 0.15,
  },
  upShare: 0.45, // hair hardly lifts, the hat is above it
  backShare: 0.8,
  wave: {
    size: 0.0045,
    perSpeed: 0.0016,
    rate: 0.45, // Hz
    ratePerSpeed: 0.12,
    maxSpeed: 7,
    waterShare: 0.6,
  },
} as const satisfies PlayerHairConfig;
