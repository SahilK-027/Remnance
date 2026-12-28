import type { CameraConfig } from '../Types/camera';

export const CAMERA = {
  fov: 55, // deg
  near: 0.1,
  far: 2400,
  startDistance: 4,
  startHeight: 2,
  lookAtHeight: 1.2,
  minDistance: 2.5,
  maxDistance: 6.5,
  minPolar: 0.3,
  maxPolar: 1.62,
  rotateSpeed: 1,
  zoomSpeed: 0.9,
  orbitDamping: 0.085,
  aimOrbitDamping: 0.35, // share per frame while aiming, near direct so the crosshair tracks the hand
  followSmoothness: 0.2,
  groundClearance: 0.5,
  waterClearance: 0.35, // over the still level, clear of the moving surface so a fall never takes the view under
  blockMargin: 0.3,
  shotReturn: 0.9, // from a talk shot back behind Inyo
  playerFade: {
    gone: 0.5, // from the camera to her body, no longer drawn
    solid: 1.1, // fully drawn, nearer than the aim camera ever sits
    ease: 14,
  },
} as const satisfies CameraConfig;
