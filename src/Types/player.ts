export interface SwimConfig {
  readonly chestOffset: number;
  readonly minDepth: number;
  readonly hysteresis: number;
  readonly switchDelay: number;
  readonly speedMultiplier: number;
  readonly pitch: number;
  readonly buoyancyTargetDepth: number;
  readonly buoyancyStrength: number;
  readonly buoyancyDamping: number;
  readonly buoyancyForceMin: number;
  readonly buoyancyForceMax: number;
}

export interface PlayerConfig {
  readonly radius: number;
  readonly height: number;
  readonly walkSpeed: number;
  readonly sprintMultiplier: number;
  readonly turnSpeed: number;
  readonly stopRate: number;
  readonly maxWalkableSlope: number;
  readonly climbMinSlope: number;
  readonly slideFriction: number;
  readonly slideMaxSpeed: number;
  readonly idleDriftSlipSpeed: number;
  readonly linearDamping: number;
  readonly friction: number;
  readonly density: number;
  readonly maxStepHeight: number;
  readonly crossfadeTime: number;
  readonly jumpFadeTime: number;
  readonly jumpLandingFadeTime: number;
  readonly groundDistance: number;
  readonly maxGroundingSpeed: number;
  readonly fallMinClearance: number;
  readonly fallMinDownSpeed: number;
  readonly fallEnterSteps: number;
  readonly swim: SwimConfig;
}

export type PlayerClip =
  | 'idle'
  | 'run'
  | 'sprint'
  | 'jumpInPlace'
  | 'jumpMoving'
  | 'falling'
  | 'slipping'
  | 'swim';
