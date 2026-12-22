import type { LiliesConfig } from '../Types/lilies';

export const LILIES = {
  activeRadius: 80,
  unloadMargin: 0,
  minMove: 0.5,
  gridCellSize: 40,
  pads: {
    color: 0xeade6d,
    surfaceOffset: 0.04,
    pushRadius: 1.8,
    maxPush: 1.3,
  },
  flowers: {
    surfaceOffset: -0.125,
    pushRadius: 1.5,
    maxPush: 1.2,
  },
} as const satisfies LiliesConfig;
