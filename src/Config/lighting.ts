import type { LightingConfig } from '../Types/lighting';

export const LIGHTING = {
  key: {
    distance: 7.07, // m from the focus along the light direction
    minElevation: 0.35, // rad, shadows never stretch past this
    shadowMapSize: 1024,
    shadowRadius: 1.2,
    shadowCameraSize: 7,
    shadowCameraNear: -35,
    shadowCameraFar: 40,
    shadowBias: -0.00017,
    shadowNormalBias: 0.035,
    shadowFloor: 0.4, // a shadowed surface keeps at least this share of the lit one
    shadowStrengthMin: 0.35,
  },
  fill: { offset: { x: 0, y: 1, z: 2 } },
  back: { offset: { x: -2, y: 2, z: -2 } },
  hemisphere: {
    intensityOfFill: 0.55,
    groundTint: 0x9a8260,
  },
} as const satisfies LightingConfig;
