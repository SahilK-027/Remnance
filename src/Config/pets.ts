import type {
  BatGuardConfig,
  BirdClip,
  BirdFlightConfig,
  BirdState,
  BirdStrike,
  BoneSteeringConfig,
  ForagerConfig,
  WingBeatConfig,
} from '../Types/pets';

const DEGREE = Math.PI / 180;

export const INYO_SPACE = {
  middle: 0.8, // over her feet
  up: 1.8, // above and below the middle
  across: 1.12, // her shoulder plus half a wingspan
  margin: 0.45,
  push: 5, // the fastest a bird is moved off her
  brake: 25, // how hard a bird heading into her slows down
} as const;

export const MAVI_FLIGHT: BirdFlightConfig = {
  followSpeed: 3.6,
  sprintSpeed: 13.2,
  catchUpSpeed: 12.5,
  maxAcceleration: 20,
  glideDecay: 0.98,
  followDistance: 2,
  followHeight: 1.9,
  side: 1.1,
  sway: { sway: 0.5, weave: 0.8, swoop: 0.3 },
  catchUpDistance: 7,
  leash: 18,
  glideBehind: { from: 7, until: 4 },
  sink: { speed: 6, from: 2.2, until: 0.8, circleSpeed: 7, circleRadius: 3 },
  movingAbove: 0.4,
  sprintAbove: 4.5,
  chaseMargin: 1.4,
  aimPark: { distance: 6, height: 1, side: 0 },
  bob: { amplitude: 0.12, frequency: 4 },
  clearance: 0.8,
  cameraClearance: 3,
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
    headingAbove: 0.15,
    stiffness: 7.5,
    damping: 1,
    maxRate: 3.2,
    bankPerRate: 0.17,
    bankPerSpeed: 0.025,
    bankEase: 4,
    maxBank: 30 * DEGREE,
    pitchShare: 0.65,
    pitchEase: 3.5,
    maxPitch: 22 * DEGREE,
  },
};

export const REVA_FLIGHT: BirdFlightConfig = {
  ...MAVI_FLIGHT,
  glideDecay: 0.985,
  followDistance: 1.9,
  side: -1.1,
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
    headingAbove: 0.15,
    stiffness: 6.5,
    damping: 1,
    maxRate: 3,
    bankPerRate: 0.18,
    bankPerSpeed: 0.03,
    bankEase: 3.5,
    maxBank: 38 * DEGREE,
    pitchShare: 0.75,
    pitchEase: 4,
    maxPitch: 38 * DEGREE,
  },
};

export const MAVI = {
  scale: 0.088, // 1.03 m from beak to tail, wings 1.48 m across
  clips: {
    sprinting: { name: 'macaw_fly_cycle', speed: 1.1 },
    following: { name: 'macaw_fly_cycle', speed: 0.95 },
    exploring: { name: 'macaw_fly_cycle', speed: 0.85 },
    diving: { name: 'macaw_fly_dive', speed: 1 },
    gliding: { name: 'macaw_fly_roam', speed: 1, from: 2.3 },
  },
  clipEase: 9,
  wingBeat: { tip: 'tip_L', swing: 2.5 },
  steering: {
    spine: ['body_top0', 'body_top1'],
    head: ['head'],
    tail: ['tail0', 'tail1', 'tail2', 'tail3', 'tail4', 'tail5'],
    ease: 6,
    spineYawPerRate: 0.03,
    maxSpineYaw: 4 * DEGREE,
    spineRollShare: 0.1,
    maxSpineRoll: 3 * DEGREE,
    headYawPerRate: 0.1,
    maxHeadYaw: 13 * DEGREE,
    headLevel: 0.35,
    tailYawPerRate: 0.06,
    maxTailYaw: 9 * DEGREE,
  },
  forager: {
    toast: 'Mavi found food. See your map.',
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
  readonly clips: Record<BirdState | 'gliding', BirdClip>;
  readonly clipEase: number;
  readonly wingBeat: WingBeatConfig;
  readonly steering: BoneSteeringConfig;
  readonly forager: ForagerConfig;
};

export const REVA = {
  scale: 0.09, // 0.58 m from head to tail, wings 1.33 m across
  clips: {
    sprinting: { name: 'owl_fly_flap', speed: 2 },
    following: { name: 'owl_fly_flap', speed: 1.6 },
    exploring: { name: 'owl_fly_flap', speed: 1.25 },
    diving: { name: 'owl_dive', speed: 1 },
    gliding: { name: 'owl_fly_glide', speed: 1 },
  },
  clipEase: 9,
  wingBeat: { tip: 'tip_L', swing: 2.5 },
  strike: { name: 'owl_strike', contact: 0.3, ease: 14 },
  steering: {
    spine: ['body'],
    head: ['neck', 'head'],
    tail: ['tail', 'tail_end'],
    ease: 5,
    spineYawPerRate: 0.06,
    maxSpineYaw: 9 * DEGREE,
    spineRollShare: 0.15,
    maxSpineRoll: 5 * DEGREE,
    headYawPerRate: 0.1,
    maxHeadYaw: 18 * DEGREE,
    headLevel: 0.3,
    tailYawPerRate: 0.12,
    maxTailYaw: 18 * DEGREE,
  },
  guard: {
    radius: 30,
    calm: 4,
    retryAfter: 2,
    diveSpeed: 16,
    diveAcceleration: 45,
    diveResponse: 8, // dive speed in about 0.3 s
    diveCeiling: 4,
    leadMax: 0.5,
    talonDrop: 0.145,
    strikeAt: 0.55,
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
    lure: {
      near: 14, // of Inyo, the bats come this close before she goes
      time: 20, // the bats stay on her, once in a fight
      radius: 5,
      height: 2.6,
      speed: 8,
      ahead: 0.7, // round the circle she steers for
      acceleration: 30,
      response: 5,
      body: 1.2, // under her, where the bats aim
    },
  },
} as const satisfies {
  readonly scale: number;
  readonly clips: Record<BirdState | 'gliding', BirdClip>;
  readonly clipEase: number;
  readonly wingBeat: WingBeatConfig;
  readonly strike: BirdStrike;
  readonly steering: BoneSteeringConfig;
  readonly guard: BatGuardConfig;
};
