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
    position: [0, 0.28, 0.25],
    rotation: [0.2, 0, 0],
    scale: 1,
  },
  trail: {
    points: 48,
    lifetime: 0.9,
    width: 0.06,
    minSegment: 0.12,
    opacity: 0.85,
    lengthFadePow: 1.1, // higher gives a shorter visible tail
    speedFadeLow: 6,
    speedFadeHigh: 11,
    speedFadeRate: 6,
    headFade: 0.18,
    headWidth: 0.35,
    headTaper: 0.35,
  },
} as const satisfies GliderConfig;
