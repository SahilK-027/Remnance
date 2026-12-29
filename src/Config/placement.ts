export const PLACEMENT_FIELD = {
  x: 0,
  groundY: 1,
  z: 2,
  yaw: 3,
  scale: 4,
  cluster: 5, // trees and flowers
  leafVariant: 6, // trees only
} as const;

export const BEND_FIELD = {
  lean: 0, // from upright, at the ground
  top: 1, // from upright, where the crown starts
  way: 2, // before the tree's own turn
} as const;

export const BUSH_FIELD = {
  x: 0,
  groundY: 1,
  z: 2,
  scaleX: 3,
  scaleY: 4,
  scaleZ: 5,
  cluster: 6,
} as const;

export const LEAF_FIELD = {
  x: 0,
  y: 1,
  z: 2,
  normalX: 3,
  normalY: 4,
  normalZ: 5,
  roll: 6, // unused: billboards face the camera, so a roll never shows
  size: 7,
} as const;

export const CROWN_FIELD = {
  x: 0,
  y: 1,
  z: 2,
  scale: 3,
  type: 4,
  variant: 5, // palette of that type
  cluster: 6,
} as const;

export const LILY_FIELD = {
  x: 0,
  z: 1,
  yaw: 2,
  scale: 3,
  frequency: 4, // sway speed share, about 0.8 to 1.2
  amplitude: 5, // sway size share, about 0.7 to 1.25
  phase: 6,
  cluster: 7,
} as const;

export const BUTTERFLY_FIELD = {
  x: 0,
  y: 1, // flight centre height, not ground
  z: 2,
  flightPhase: 3,
  flightSpeed: 4, // rad/s along the path
  flightRadius: 5,
  verticalAmplitude: 6,
  flapPhase: 7,
  flapFrequency: 8,
  palette: 9,
  colorVariation: 10,
  cluster: 11,
} as const;

export const FIREFLY_FIELD = {
  x: 0,
  y: 1, // drift centre height, not ground
  z: 2,
  driftPhase: 3,
  driftSpeed: 4,
  driftRadius: 5,
  verticalAmplitude: 6,
  flapPhase: 7,
  flashPeriod: 8,
  flashPhase: 9,
  brightness: 10,
  cluster: 11, // flower cluster
} as const;
