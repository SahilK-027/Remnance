import type { SpiresConfig } from '../Types/spires';

export const SPIRES = {
  sites: [
    {
      id: 'riverSpire',
      x: -167.7,
      z: 198.7,
      height: 17.1, // crown ~21 m, level with the cliff across the river, centred where the floating rocks lead
      yaw: 0.4,
      girth: 1,
    }, // Blue, south bank of the river under the north cliff
    {
      id: 'ringSpire',
      x: -253,
      z: -185,
      height: 10.3, // crown ~14.7 m, about 1.5 m under a steady glide after ring 8; climbing only works on terrain, so it can't be scaled
      yaw: 1.61, // the flat crown reaches on along the flight
      girth: 2.2, // a crown about 6.5 m wide; a third of its foot stands in the stream, which stays about 13 m wide
    }, // Red, the end of the ring trial
  ],
  sink: 1.5,
  footShare: 0.3, // the model's base is about 0.6 m across per 1 m of height
  friction: 0.2, // low, so a jump into the wall slides down instead of sticking
  visitGap: 4,
  footBand: 0.08,
  footCore: 0.85,
  navReach: 0.5, // m
  flightReach: 1.5, // m
  surface: {
    patchScale: 0.55,
    toneScale: 0.35,
    cover: [0.42, 0.58],
    up: [0.55, 0.85],
  },
  plants: {
    flowers: 16,
    bushes: 3,
    upward: 0.85,
    flowerSpacing: 0.7,
    bushSpacing: 1.8,
    chestClear: 2.5,
    bushBelowTop: 1.5,
    waterClear: 0.3,
    groundClear: 1,
    flowerLift: 0.257,
    flowerScale: [0.32, 0.48],
    bushScale: [0.22, 0.32],
    tries: 40,
    seed: 4417,
  },
} as const satisfies SpiresConfig;
