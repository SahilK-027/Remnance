import type { FogConfig } from '../Types/fog';

export const FOG = {
  aerialDesat: 0.35,
  skyMatch: 0.7,
  luminance: 0.06,
  milk: 0.3,
  airDensity: 0.0009,
  airStart: 60,
  airMax: 0.5,
  climbStart: 6,
  climbStretch: 0.05,
  inscatterWhite: 0.5,
  inscatterSunTint: 0.2,
  altitude: { heightStart: 0.17, heightFull: 0.5, minScale: 0.55 },
  interior: {
    fogStartMul: 0.25,
    scatterMul: 2.4,
    fogDarken: 0.4,
    keyLightMul: 0.55,
    fillLightMul: 0.7,
    response: 1.2,
    aboveGround: [6, 16],
  },
  canopy: {
    shade: 0.5,
    fleck: 0.45,
    fleckScale: 0.3,
    top: 14,
    nearRadius: 90,
    nearThreshold: 0.05,
    fadeResponse: 0.5,
  },
} as const satisfies FogConfig;
