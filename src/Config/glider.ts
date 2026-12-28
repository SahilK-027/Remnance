import type { GliderConfig } from '../Types/glider';

export const GLIDER = {
  launchUpVelocity: 9,
  launchForwardVelocity: 4,
  launchMaxTime: 1.2,
  landClearance: 1.8,
  landArmMargin: 1.5, // m above landClearance before landing arms after a ground launch or a low deploy
  touchdownClearance: 0.2, // m, ground contact stows even before landing arms
  landArmTime: 3, // s of flight after which landing arms anyway
  cooldownTime: 180,
  cooldownRatio: 3,
  forwardSpeed: 9, // m/s, with sinkRate sets a 12:1 glide
  minSpeed: 2,
  sinkRate: 0.75,
  minSink: 0.2,
  tired: { speed: 0.85, sink: 7 }, // times the normal speed and sink while her stamina is spent
  raiseTime: 1.6,
  diveSpeedBonus: 4,
  diveSinkBonus: 2.5,
  flareSpeedPenalty: 4, // m/s while S is held
  flareSinkReduction: 0.25,
  turnRate: 1.6,
  controlLerp: 8,
  blockedSpeedShare: 0.3, // flying slower than this share of the wanted speed counts as pinned on a wall
  blockedTime: 0.2,
  avoidTime: 1.2,
  stuckTime: 2.5, // s pinned in a row before the canopy folds, for nooks it cannot turn out of
  avoidTurnRate: 2.4,
  avoidSpeedShare: 0.35,
  bankAngle: 0.45,
  playerBankFactor: 0.4,
  bankLerp: 5,
  pitchAngle: 0.25,
  deployBlendTime: 0.5,
  canopyOpenTime: 0.55,
  canopyStowTime: 0.22,
  modelYawOffset: Math.PI, // the model faces -z, this turns it to the heading
  handBones: ['mixamorigLeftHand', 'mixamorigRightHand'],
  attach: {
    position: [0, 0.253, 0.289], // puts the bar in her palms
    rotation: [0.2, 0, 0],
    scale: 1,
  },
  cloth: {
    billow: 0.02,
    flutter: 0.009,
    rate: 9, // how fast the ripples run towards the hem at cruise speed
    cruiseSpeed: 9, // matches forwardSpeed
    maxStrength: 1.4,
    ease: 5,
    flowWrap: 200 * Math.PI, // every wave in the shader repeats here
  },
  trail: {
    points: 48,
    lifetime: 0.9,
    width: 0.09,
    spread: 2.2, // width of a point at the end of its life, in widths
    drift: 0.055,
    tipTrim: [0, 0, 0.16], // out, up and forward from the rear corners of the model to the wing tips
    ribbonGap: 41, // stretch of air pattern between the two sides so they never match
    minSegment: 0.12,
    opacity: 0.6,
    lengthFadePow: 1.1, // higher gives a shorter visible tail
    speedFadeLow: 6,
    speedFadeHigh: 11,
    speedFadeRate: 6,
    headFade: 0.18,
    headWidth: 0.3,
    headTaper: 0.35,
  },
} as const satisfies GliderConfig;
