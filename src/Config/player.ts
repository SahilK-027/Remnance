import type { PlayerConfig } from '../Types/player';

export const PLAYER = {
  spawn: {
    freshAboveWater: 2,
    aboveWater: 1.2,
    lowland: 0.45,
    dryRings: [5, 10], // m, rings round a fresh start with no water on them
    ringDirections: 8,
    ringAboveWater: 0.8,
    neighbourStep: 3,
    neighbourAboveWater: 0.6,
    maxRise: 0.8,
    nearTree: 70, // forest cover tree-proximity byte a spawn stays under
    deepForest: 30, // forest cover deep-forest byte a spawn stays under
    searchStep: 3,
    searchRings: 60,
    edgeMargin: 10,
    safeMaxY: 500, // m, a saved spot above this is a stranded shrine hall position
    safeMinY: -0.5, // m, a saved spot below this fell through the terrain
    snapBelow: 0.5,
    snapAbove: 10,
    perchReach: 1.5, // m above and below a saved spot searched for a spire or floating rock to stand back on
    perchLift: 0.3,
  },
  radius: 0.27,
  height: 1.5,
  walkSpeed: 4,
  sprintMultiplier: 1.75,
  turnSpeed: 25,
  stopRate: 8,
  maxWalkableSlope: 40, // deg
  climbMinSlope: 28, // deg
  slideFriction: 0.5,
  slideMaxSpeed: 12,
  idleDriftSlipSpeed: 0.25,
  linearDamping: 0.1,
  friction: 0.2,
  density: 1,
  maxStepHeight: 0.6,
  stairs: {
    height: 0.45, // the tallest step she walks up inside a shrine
    drop: 0.55, // the most she follows down, two steps
    minRise: 0.02,
    near: 0.3, // ahead of her centre the next step is looked for, just past her radius
    far: 0.5,
    maxLiftSpeed: 6,
    holdWithin: 0.04, // over a step at which she stands still on it
    minFloorNormal: 0.7,
    caughtShare: 0.05, // of her walking speed, slower than this a seam between two floor pieces has caught her
    caughtWithin: 0.01,
    samples: 4, // floor heights read each way to draw her on an even slope
    reach: 0.4, // each way
    blendTime: 0.18,
    followRate: 14, // higher follows the slope closer, lower is smoother
    freeSpeed: 0.5, // upward, a lift too small to see that frees her
  },
  crossfadeTime: 0.2,
  jumpFadeTime: 0.1,
  idleAction: { wait: [7, 14], fadeTime: 0.15 }, // looking around or tapping her boot
  jumpHeight: 1,
  jumpHeightMoving: 1.2,
  jumpCoyoteTime: 0.12,
  jumpBufferTime: 0.15,
  jumpAirControl: 4,
  airborneClearance: 0.12,
  terrainBand: 0.3, // m between the ground ray's hit and the terrain for Inyo to count as on terrain, not on an object
  jumpLandingFadeTime: 1,
  groundDistance: 1.98,
  maxGroundingSpeed: 5,
  fallMinClearance: 1.5,
  fallMinDownSpeed: 2,
  fallEnterSteps: 3,
  swim: {
    chestOffset: -0.1,
    minDepth: 0.8,
    hysteresis: 0.15,
    switchDelay: 0.25,
    speedMultiplier: 0.7,
    pitch: -0.3,
    buoyancyTargetDepth: -0.12,
    buoyancyStrength: 25,
    buoyancyDamping: 8,
    buoyancyForceMin: -15,
    buoyancyForceMax: 25,
    splashEntryDamping: 0.3, // share of fall speed kept when stepping off the boat into deep water
  },
  stamina: {
    max: 100,
    sprintDrain: 15.4,
    climbDrain: 8.7,
    swimDrain: 4,
    swimSprintDrain: 15.4,
    treadRegenScale: 0.5, // floating still
    tiredSpeed: 0.5, // land speed while exhausted
    swimTiredSpeed: 0.6,
    paddleDrain: 3,
    paddleTiredSpeed: 0.6, // boat thrust and top speed while exhausted
    regenDelay: 0.5,
    regenRate: 20,
    exhaustedRegenScale: 0.667,
    bonusRing: 0.4, // share of max one cooked bonus ring holds; spent first, never regenerates
    bonusRings: 1.5, // most bonus rings held at once
  },
  hitKnockback: { speed: 4, time: 0.18, up: 0 }, // m/s away from the biter, s it eases out over, m/s up
  health: {
    max: 6, // hearts
    goldMax: 6, // hearts of damage the one golden heart soaks, lost first, refilled only by a Goldcap
    fallSafeHeight: 8,
    fallMetresPerHeart: 4,
    regenDelay: 25,
    regenEvery: 12,
    hitImmuneTime: 0.9,
    deathWatch: 2, // Inyo's death clip lands at 1.9
    deathFade: 1.4,
    deathHold: 1.1,
    wakeFade: 0.8,
    flashTime: 0.5,
    flashColor: '#ff3d1f', // on the dark parts of a hit body
    flashLight: '#ff9a50', // on its bright parts
    halo: {
      size: [2.6, 3],
      lift: 0.8, // from her feet to its middle
      color: '#ff5a24',
      strength: 0.55,
    },
  },
  tired: {
    shown: 0.01, // below this the pose is left alone
    inRate: 3,
    outRate: 2.5,
    breath: 1.5, // s per breath
    inhale: 0.4, // share of a breath spent breathing in
    settle: 5, // how fast she goes between the standing pose and the lighter moving one
    bones: [
      {
        name: 'mixamorigSpine',
        stand: [0.08, 0],
        move: [0.07, 0],
        heave: [-0.02, 0],
      },
      {
        name: 'mixamorigSpine1',
        stand: [0.14, 0],
        move: [0.12, 0],
        heave: [-0.06, 0],
      },
      {
        name: 'mixamorigSpine2',
        stand: [0.15, 0],
        move: [0.13, 0],
        heave: [-0.07, 0],
      },
      {
        name: 'mixamorigNeck',
        stand: [0.04, 0],
        move: [0.05, 0],
        heave: [0.04, 0],
      },
      {
        name: 'mixamorigHead',
        stand: [0, 0],
        move: [0.03, 0],
        heave: [0.05, 0],
      },
      {
        name: 'mixamorigLeftShoulder',
        stand: [0.28, 0],
        move: [0.12, 0],
        heave: [-0.26, 0],
      },
      {
        name: 'mixamorigLeftArm',
        stand: [-0.24, 0.32],
        move: [0, 0],
        heave: [0.2, -0.1],
      },
      {
        name: 'mixamorigRightShoulder',
        stand: [0.28, 0],
        move: [0.12, 0],
        heave: [-0.26, 0],
      },
      {
        name: 'mixamorigRightArm',
        stand: [-0.24, -0.32],
        move: [0, 0],
        heave: [0.2, 0.1],
      },
    ],
  },
} as const satisfies PlayerConfig;
