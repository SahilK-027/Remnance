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
  maxPolar: 2.4,
  lookUp: {
    from: 1.62, // polar angle where the view starts to keep its own direction over the ground, also the most a respawn or a save starts with
    full: 2,
    floorReach: 5, // below her feet, deeper than the camera can sink
    floorRise: 10,
    floorFall: 3, // slow, so the view does not plunge when she drops off a ledge
  },
  rotateSpeed: 1,
  zoomSpeed: 0.9,
  orbitDamping: 0.085,
  aimOrbitDamping: 0.35, // share per frame while aiming, near direct so the crosshair tracks the hand
  followSmoothness: 0.2,
  groundClearance: 0.5,
  waterClearance: 0.35, // over the still level, clear of the moving surface so a fall never takes the view under
  blockMargin: 0.3,
  shotReturn: 0.9, // from a talk shot back behind Inyo
  room: {
    distance: 3.6, // farthest from her inside a house
    halfWidth: 0.13,
    margin: 0.12, // kept free before a wall
    near: 2.1, // walls to the side never bring the camera closer than this
    enough: 1.9, // free distance behind her that needs no lift
    lifts: [0, 0.25, 0.5, 0.75, 1], // rad, tried in turn to look over her in a tight spot
    turns: [0.2, 0.45, 0.8], // rad to each side looked at, so the camera moves in before a wall comes
    slack: 3.2, // distance a wall may be nearer per rad it is to the side
    easeIn: 11,
    easeOut: 4.5,
    liftEase: 9,
  }, // inside the village houses
  playerFade: {
    gone: 0.5, // from the camera to her body, no longer drawn
    solid: 1.1, // fully drawn, nearer than the aim camera ever sits
    ease: 14,
  },
} as const satisfies CameraConfig;
