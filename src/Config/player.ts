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
    splashEntryDamping: 0.3, // share of fall speed kept when stepping off the boat into deep water
  },
  stamina: {
    max: 100,
    sprintDrain: 15.4, // per s
    climbDrain: 8.7, // per s
    swimDrain: 4, // per s
    swimSprintDrain: 15.4, // per s
    treadRegenScale: 0.5, // floating still
    tiredSpeed: 0.5, // land speed while exhausted
    swimTiredSpeed: 0.6, // swim speed while exhausted
    paddleDrain: 3, // per s
    paddleTiredSpeed: 0.6, // boat thrust and top speed while exhausted
    regenDelay: 0.5, // s
    regenRate: 20, // per s
    exhaustedRegenScale: 0.667,
  },
  hitKnockback: { speed: 4, time: 0.18, up: 0 }, // m/s away from the biter, s it eases out over, m/s up
  health: {
    max: 6, // hearts
    goldMax: 1, // hearts, lost first, never regenerates without special type of mushroom
    fallSafeHeight: 8, // m
    fallMetresPerHeart: 4, // m
    regenDelay: 25, // s after the last hit
    regenEvery: 12, // s per heart
    hitImmuneTime: 0.9, // s after a creature's hit before the next can land
    deathFade: 0.9, // s to black
    deathHold: 0.7, // s of black before waking
    wakeFade: 0.8, // s
    flashTime: 0.35, // s
    flashColor: '#ff3d1f',
  },
} as const satisfies PlayerConfig;
