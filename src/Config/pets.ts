import type {
  BatGuardConfig,
  BirdFlightConfig,
  BirdState,
  BoneSteeringConfig,
  ForagerConfig,
  TorchAttach,
  TorchConfig,
} from '../Types/pets';

const DEGREE = Math.PI / 180;

export const MAVI_FLIGHT: BirdFlightConfig = {
  followSpeed: 3.6,
  sprintSpeed: 13.2,
  catchUpSpeed: 10.8,
  maxAcceleration: 8,
  glideDecay: 0.98,
  followDistance: 2,
  followHeight: 1.9,
  side: 0,
  sway: { sway: 0.5, weave: 0.8, swoop: 0.3 },
  catchUpDistance: 7,
  leash: 18,
  movingAbove: 0.4,
  sprintAbove: 4.5,
  chaseMargin: 1.4,
  aimPark: { distance: 6, height: 1, side: 0 },
  bob: { amplitude: 0.12, frequency: 4 },
  clearance: 0.8,
  cameraClearance: 1.6,
  roam: {
    kind: 'waypoint',
    speed: 1.4,
    distance: { min: 1, range: 2 },
    height: { min: 1.2, range: 1.6 },
    turnSpread: 1.3,
    veerChance: 0.35,
    arrive: 1,
    slowFrom: 2.2,
    dwellSpeed: 0.4,
    legTimeout: 4,
    dwell: { min: 0.5, range: 1.7 },
  },
  turn: {
    kind: 'spring',
    headingAbove: 0.15,
    stiffness: 7,
    damping: 1,
    maxRate: 3.2,
    bankPerRate: 0.22,
    bankEase: 4,
    maxBank: 32 * DEGREE,
    pitchShare: 0.65,
    pitchEase: 3.5,
    maxPitch: 22 * DEGREE,
  },
};

export const REVA_FLIGHT: BirdFlightConfig = {
  ...MAVI_FLIGHT,
  maxAcceleration: 7,
  glideDecay: 0.985,
  followDistance: 2.4,
  side: -0.8, // world x, not Inyo's left
  sway: { sway: 0.4, weave: 0.65, swoop: 0.25 },
  aimPark: { distance: 6, height: 1, side: -0.8 },
  bob: { amplitude: 0.1, frequency: 2.6 },
  roam: {
    kind: 'hop',
    speed: 1.1,
    far: { distance: { min: 4, range: 8 }, height: { min: 1.5, range: 2.5 } },
    near: { distance: { min: 2, range: 3 }, height: { min: 1.2, range: 1.5 } },
    arrive: 1.2,
    farTime: 4,
    nearTime: 1.5,
    again: 0.65,
  },
  turn: {
    kind: 'ease',
    headingAbove: 0.01,
    rate: 5,
    bankPerSideways: 0.3,
    bankEase: 2.4,
    maxBank: 22 * DEGREE,
  },
};

export const MAVI = {
  scale: 0.015,
  torch: {
    bone: 'body_top1', // moves the head; axes from the bind pose, so the numbers look arbitrary
    position: [0.0445, 0.011, 0.1829],
    rotation: [0.5, 0, 0], // forward and out, clear of the wings
    basis: [
      [0.867, 0.188, 0.461], // torch tip curl to head up
      [-0.208, 0.978, -0.008], // stick to sideways
      [-0.453, -0.089, 0.887], // to forward
    ],
    grip: 0.18, // near the cut end, the flame sits well out to the side
  },
  clip: 'fly_cycle',
  clipSpeed: { sprinting: 1.8, following: 1.3, exploring: 0.9, diving: 0.9 },
  steering: {
    spine: ['body_top0', 'body_top1'],
    tail: ['tail0', 'tail1', 'tail2', 'tail3', 'tail4', 'tail5'],
    ease: 6,
    spineYawPerRate: 0.08,
    maxSpineYaw: 13 * DEGREE,
    spineRollShare: 0.3,
    maxSpineRoll: 10 * DEGREE,
    tailYawPerRate: 0.1,
    maxTailYaw: 17 * DEGREE,
  },
  forager: {
    toast: 'Mavi found something to eat. It is marked on your map',
    every: 120,
    retry: 15,
    radius: 50, // forage is drawn out to 55 m
    minDistance: 8,
    handedOver: 3.5,
    leash: 90,
    perCarried: 6,
    lowHearts: 0.5,
    mushroomBonus: 40,
  },
} as const satisfies {
  readonly scale: number;
  readonly torch: TorchAttach;
  readonly clip: string;
  readonly clipSpeed: Record<BirdState, number>;
  readonly steering: BoneSteeringConfig;
  readonly forager: ForagerConfig;
};

export const REVA = {
  scale: 0.0125, // the GLB is about 45 units tall
  torch: {
    bone: 'Bip001_Head_00_14', // forward +Y, up +X, sides ±Z
    position: [0.02, 0.085, 0],
    rotation: [Math.PI / 2, 0, 0],
    basis: null,
    grip: 0.12,
  },
  clipSpeed: { sprinting: 1.8, following: 1.3, exploring: 0.8, diving: 0.8 },
  guard: {
    radius: 30,
    askAt: 0.8,
    answerTime: 7,
    calm: 4,
    huntEvery: 6,
    guardEvery: 8,
    guardNear: 9,
    retryAfter: 2,
    diveSpeed: 16,
    diveAcceleration: 45,
    diveResponse: 8, // dive speed in about 0.3 s
    diveCeiling: 4,
    leadMax: 0.5,
    strikeAt: 1.4,
    strikePass: 2.4,
    passMargin: 0.15,
    maxDive: 1.5,
    diveSlack: 1.3,
    recoverTime: 2,
    recoverSide: 2.5,
    recoverHeight: 1.9,
    recoverReach: 1.5,
    recoverSlowFrom: 5,
    fightLeash: 60,
    fightMemory: 10,
  },
} as const satisfies {
  readonly scale: number;
  readonly torch: TorchAttach;
  readonly clipSpeed: Record<BirdState, number>;
  readonly guard: BatGuardConfig;
};

export const TORCH: TorchConfig = {
  lightOn: { from: 18, to: 19.5 },
  lightOff: { from: 4.5, to: 6 },
  glowRate: 2.5,
  shown: 0.002,
  stickLength: 0.27,
  flame: {
    width: 0.26,
    height: 0.36,
    body: [1, 0.12, 0.01],
    core: [1, 0.68, 0.08],
  },
  ember: { colour: 0xff3a08, strength: 1.1 },
  light: {
    colour: 0xff9a40,
    intensity: 3.2,
    distance: 24,
    decay: 1, // gentle, so the bird a hand away is not blown out
    lift: 0.5,
  },
  flicker: [
    [0.06, 11.3, 0],
    [0.04, 23.7, 1.3],
    [0.05, 5.1, 0],
  ],
};
