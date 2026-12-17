import type { SpiresConfig } from '../Types/spires';

export const SPIRES = {
  sites: [
    {
      id: 'riverSpire',
      x: -166,
      z: 200,
      height: 17, // crown ~21 m, level with the cliff across the river
      yaw: 0.4,
    }, // Blue, south bank of the river under the north cliff
  ],
  sink: 1.5,
  footShare: 0.36, // the model is about 0.7 m across per 1 m of height
  bands: 8,
  bandOverlap: 0.15,
  friction: 0.2, // low, so a jump into the wall slides down instead of sticking
  visitGap: 4,
  foliageLight: 0.6,
  footBand: 0.08,
  footCore: 0.85,
  navReach: 0.5, // m
  flightReach: 1.5, // m
} as const satisfies SpiresConfig;
