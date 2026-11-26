import type { LightingConfig } from '../Types/lighting';

export const LIGHTING = {
  key: {
    color: 0x777777,
    intensity: 10,
    orbitRadius: 5,
    orbitHeight: 5,
    shadowMapSize: 1024,
    shadowRadius: 1.2,
    shadowCameraSize: 7,
    shadowCameraNear: -35,
    shadowCameraFar: 40,
    shadowBias: -0.00017,
    shadowNormalBias: 0.035,
  },
  fill: {
    color: 0x777777,
    intensity: 0.7,
    offset: { x: 0, y: 1, z: 2 },
  },
  back: {
    color: 0x777777,
    intensity: 1,
    offset: { x: -2, y: 2, z: -2 },
  },
  hemisphere: {
    intensityOfFill: 0.55,
    groundTint: 0x9a8260,
  },
} as const satisfies LightingConfig;
