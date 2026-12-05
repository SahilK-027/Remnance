import type { CameraConfig } from '../Types/camera';

export const CAMERA = {
  fov: 55, // deg
  near: 0.1, // m
  far: 2400, // m
  startDistance: 4.5, // m
  startHeight: 2, // m
  lookAtHeight: 1.2, // m
  minDistance: 2.5, // m
  maxDistance: 7.5, // m
  minPolar: 0.3, // rad
  maxPolar: 1.62, // rad
  rotateSpeed: 1,
  zoomSpeed: 0.9,
  orbitDamping: 0.05,
  followSmoothness: 0.2,
  groundClearance: 0.5, // m
  blockMargin: 0.3, // m the camera stays in front of a blocking collider
} as const satisfies CameraConfig;
