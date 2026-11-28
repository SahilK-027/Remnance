export const PLACEMENT_FIELD = {
  x: 0,
  groundY: 1,
  z: 2,
  yaw: 3,
  scale: 4,
  cluster: 5, // trees and flowers
  leafVariant: 6, // trees only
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

export const LILY_FIELD = {
  x: 0,
  z: 1,
  yaw: 2,
  scale: 3,
  frequency: 4, // sway speed share, about 0.8 to 1.2
  amplitude: 5, // sway size share, about 0.7 to 1.25
  phase: 6, // rad
  cluster: 7,
} as const;
