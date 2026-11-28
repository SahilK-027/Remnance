import type { LiliesConfig } from '../Types/lilies';

export const LILIES = {
  activeRadius: 80, // m, clusters nearer than this are drawn
  unloadMargin: 0, // m, the old game loads and unloads at the same radius
  minMove: 0.5, // m Inyo moves before the next streaming pass
  gridCellSize: 40, // m
  pads: {
    color: 0xeade6d, // tint over the pad texture
    surfaceOffset: 0.04, // m above the water level
    pushRadius: 1.8, // m around Inyo that pads drift away from
    maxPush: 1.3, // m at her feet
  },
  flowers: {
    surfaceOffset: -0.125, // m, the stem base sits under the surface
    pushRadius: 1.5,
    maxPush: 1.2,
  },
} as const satisfies LiliesConfig;
