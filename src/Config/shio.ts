import type { ShioConfig } from '../Types/shio';

export const SHIO: ShioConfig = {
  length: 1.35,
  furBrightness: 1.3, // the texture's fur is light grey, he reads white
  bend: {
    fullRate: 2,
    ease: 7,
    lookEase: 3,
    maxLook: 0.75,
    bones: [
      { bone: /^spine$/, turn: 0.15, look: 0 },
      { bone: /^chest$/, turn: 0.22, look: 0 },
      { bone: /^neck$/, turn: 0.18, look: 0.4 },
      { bone: /^head$/, turn: 0.1, look: 0.6 },
      { bone: /^pelvis$/, turn: -0.12, look: 0 },
      { bone: /^tail1$/, turn: -0.25, look: 0 },
      { bone: /^tail2$/, turn: -0.22, look: 0 },
      { bone: /^tail3$/, turn: -0.18, look: 0 },
      { bone: /^tail4$/, turn: -0.14, look: 0 },
      { bone: /^tail5$/, turn: -0.1, look: 0 },
    ],
  }, // an otter bends far more than a wolf
  feet: {
    name: 'Shio',
    legs: [
      { sole: ['handL'] },
      { sole: ['handR'] },
      { sole: ['footL'] },
      { sole: ['footR'] },
    ],
    maxLift: 0,
    prints: {
      band: 0.012, // the run lifts each paw about 0.055
      size: 1.4, // his small paws would span only 2 texels of the print map
      depth: 0.75,
    },
  },
  clipSpeed: { run: 1, swim: 0.45, dive: 0.7 },
  maxTimeScale: { run: 1.5, swim: 1.8, dive: 1.6 },
  wanderSpeed: 1.3,
  slotSide: 1.6, // Kiro takes her right
  slotBack: 0.6,
  headingFollow: 3,
  slotTurnRate: 1.6,
  startSpeed: 0.8,
  startDistance: 1.1,
  stopDistance: 0.8,
  nearDistance: 3.2,
  catchUp: 1.8,
  maxSpeed: 11,
  aside: { walk: 2, hurry: 5 }, // out of a fight, hurrying only when left far behind
  minGap: 0.8,
  headingSmooth: 0.12,
  turnGain: 4,
  turnRate: 4.5,
  turnAccel: 14,
  acceleration: 7,
  deceleration: 11,
  rateEase: 6,
  pivotFrom: 1.3,
  pivotRate: 2.3,
  pivotAccel: 7,
  turnWalk: 0.95,
  dive: { angle: 0.35, rate: 0.9, minSpeed: 0.8, pitchEase: 6 },
  fastSwim: { above: 3.6, boost: 1.15, depth: 0.3 }, // Inyo swims 2.8 m/s, sprint-swims about 4.9
  warpDistance: 45, // only just after a glide
  farWarp: 150, // further and he reappears beside her whatever she did
  afterGlide: 5, // time after landing a glide still counts for the warp
  swimDepth: 0.35,
  surfaceSink: 0.18,
  errands: {
    every: { min: 5, range: 5 },
    range: { min: 2.2, range: 2 },
    sniffTime: { min: 2, range: 1.5 },
  },
  sitAfter: 30,
  hunt: {
    range: 22, // from Inyo, with the bow out
    nearRange: 18, // from Inyo, without the bow
    markLift: 0.3, // over the water
    scanEvery: 0.4,
    speed: 5.5, // koi flee him at up to 3 times their speed of 1.25
    minDepth: 0.3,
    maxDepth: 2.5,
    catchDistance: 0.5,
    dive: { angle: 0.9, rate: 2 },
    rise: { angle: 0.8, rate: 2.2 },
    mouth: { forward: 0.12, down: 0.04 },
    dropDistance: 1.2,
    bringGiveUp: 25,
    giveUp: 14,
    dropGap: 0.9,
    backOff: 1.2,
    after: 0.5,
    bringPace: 1.1,
    wriggle: { rate: 18, roll: 0.25, yaw: 0.4 },
  },
  nav: {
    minIsland: 50,
    slotSnap: 3,
    herSnap: 10,
    herStand: 3,
    onGround: 2.5,
    holdMoved: 3,
    stuckFrom: 0.5,
    settleBlocked: 1,
    settleMoved: 3,
    settleWithin: 8,
    otherRegion: 4,
    offGridMin: 1,
    cutOffTime: 1.5,
    apartHeight: 3, // above or below her with no straight way he goes off the grid
  },
};
