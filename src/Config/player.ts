import type { PlayerConfig } from '../Types/player';

export const PLAYER = {
  spawn: {
    freshAboveWater: 2, // m a fresh start stands over the water level
    aboveWater: 1.2, // m any other spawn stands over the water level
    lowland: 0.45, // share of the terrain max height a fresh start stays under
    dryRings: [5, 10], // m, rings round a fresh start with no water on them
    ringDirections: 8,
    ringAboveWater: 0.8, // m a ring sample stands over the water level
    neighbourStep: 3, // m to the four neighbour samples
    neighbourAboveWater: 0.6, // m
    maxRise: 0.8, // m a neighbour may differ in height
    nearTree: 70, // forest cover tree-proximity byte a spawn stays under
    deepForest: 30, // forest cover deep-forest byte a spawn stays under
    searchStep: 3, // m between rings of the spiral
    searchRings: 60,
    edgeMargin: 10, // m from the map edge
    safeMaxY: 500, // m, a saved spot above this is a stranded shrine hall position
    safeMinY: -0.5, // m, a saved spot below this fell through the terrain
    snapBelow: 0.5, // m, a saved spot this far under the ground snaps onto it
    snapAbove: 10, // m, a saved spot this far over the ground snaps onto it
    perchReach: 1.5, // m above and below a saved spot searched for a spire or floating rock to stand back on
    perchLift: 0.3, // m over that surface Inyo reappears, settling onto it
  },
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
  jumpHeight: 1, // m Inyo's feet rise in a standing jump
  jumpHeightMoving: 1.2, // m in a running jump
  jumpCoyoteTime: 0.12, // s after walking off an edge that a jump still counts
  jumpBufferTime: 0.15, // s a jump pressed just before landing waits to fire
  jumpAirControl: 4, // 1/s, how fast steering bends the arc in the air
  airborneClearance: 0.12, // m of air under the feet for a jump to count as off the ground
  terrainBand: 0.3, // m between the ground ray's hit and the terrain for Inyo to count as on terrain, not on an object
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
    bonusRing: 0.4, // share of max one cooked bonus ring holds; spent first, never regenerates
    bonusRings: 1.5, // most bonus rings held at once
  },
  hitKnockback: { speed: 4, time: 0.18, up: 0 }, // m/s away from the biter, s it eases out over, m/s up
  health: {
    max: 6, // hearts
    goldMax: 6, // hearts of damage the one golden heart soaks, lost first, refilled only by a Goldcap
    fallSafeHeight: 8, // m
    fallMetresPerHeart: 4, // m
    regenDelay: 25, // s after the last hit
    regenEvery: 12, // s per heart
    hitImmuneTime: 0.9, // s after a creature's hit before the next can land
    deathWatch: 1.4, // s she is seen falling before the screen starts to darken
    deathFade: 0.9, // s to black
    deathHold: 0.7, // s of black before waking
    wakeFade: 0.8, // s
    flashTime: 0.35, // s
    flashColor: '#ff3d1f',
  },
} as const satisfies PlayerConfig;
