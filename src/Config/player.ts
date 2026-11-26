import type { PlayerConfig } from '../Types/player';

export const PLAYER = {
  radius: 0.27, // m
  height: 1.5, // m
  walkSpeed: 4, // m/s
  sprintMultiplier: 1.75,
  turnSpeed: 25, // rad/s
  stopRate: 8, // per s
  maxWalkableSlope: 40, // deg
  climbMinSlope: 28, // deg
  slideFriction: 0.5, // μ
  slideMaxSpeed: 12, // m/s
  idleDriftSlipSpeed: 0.25, // m/s
  linearDamping: 0.1,
  friction: 0.2,
  density: 1,
  maxStepHeight: 0.6, // m
  crossfadeTime: 0.2, // s
  jumpFadeTime: 0.1, // s
  jumpLandingFadeTime: 1, // s
  groundDistance: 1.98, // m
  maxGroundingSpeed: 5, // m/s
  fallMinClearance: 1.5, // m
  fallMinDownSpeed: 2, // m/s
  fallEnterSteps: 3, // physics steps
  swim: {
    chestOffset: -0.1, // m above the feet
    minDepth: 0.8, // m of water to swim, not wade
    hysteresis: 0.15, // m
    switchDelay: 0.25, // s
    speedMultiplier: 0.7,
    pitch: -0.3, // rad
    buoyancyTargetDepth: -0.12, // m, negative floats the feet above the surface
    buoyancyStrength: 25,
    buoyancyDamping: 8,
    buoyancyForceMin: -15, // m/s²
    buoyancyForceMax: 25, // m/s²
  },
} as const satisfies PlayerConfig;
