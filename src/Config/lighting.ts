import type { LightingConfig } from '../Types/lighting';

export const LIGHTING = {
  key: {
    orbitRadius: 5, // m, horizontal distance from the focus; one full turn per day
    orbitHeight: 5, // m above the focus
    shadowMapSize: 1024,
    shadowRadius: 1.2,
    shadowCameraSize: 7,
    shadowCameraNear: -35,
    shadowCameraFar: 40,
    shadowBias: -0.00017,
    shadowNormalBias: 0.035,
    shadowFloor: 0.5, // a shadowed surface keeps at least this share of the lit one
    shadowStrengthMin: 0.35,
  },
  fill: { offset: { x: 0, y: 1, z: 2 } },
  back: { offset: { x: -2, y: 2, z: -2 } },
  hemisphere: {
    intensityOfFill: 0.8,
    intensityOfKey: 0.2,
    groundTint: 0xb8a68c,
  },
} as const satisfies LightingConfig;
