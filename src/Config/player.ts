import type { PlayerConfig } from '../Types/player';

export const PLAYER = {
  radius: 0.27, // m
  height: 1.5, // m
  walkSpeed: 4, // m/s
  sprintMultiplier: 1.75,
  turnSpeed: 25, // rad/s
  stopRate: 8, // per s, share of leftover speed lost when input stops
  maxWalkableSlope: 40, // deg
  climbMinSlope: 28, // deg of uphill ground that counts as climbing
  slideFriction: 0.5, // μ
  slideMaxSpeed: 12, // m/s along the surface
  idleDriftSlipSpeed: 0.25, // m/s of smoothed idle drift that reads as slipping
  linearDamping: 0.1,
  friction: 0.2,
  density: 1,
  maxStepHeight: 0.6, // m, feet within twice this of the ground count as near it
  crossfadeTime: 0.2, // s
  jumpFadeTime: 0.1, // s
  jumpLandingFadeTime: 1, // s, jump in place back to idle
  groundDistance: 1.98, // m, feet within this of the ground count as grounded, 1.5× to stay grounded
  maxGroundingSpeed: 5, // m/s, falling faster than this never starts grounded
  fallMinClearance: 1.5, // m
  fallMinDownSpeed: 2, // m/s
  fallEnterSteps: 3, // physics steps the fall must hold before the falling clip
} as const satisfies PlayerConfig;
