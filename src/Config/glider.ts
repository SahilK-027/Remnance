import type { GliderConfig } from '../Types/glider';

export const GLIDER = {
  launchMinAltitude: 15, // m world height, standing above it lets G hop into a glide
  launchUpVelocity: 9, // m/s, the hop crests about 2 m up
  launchForwardVelocity: 4, // m/s along the heading
  launchMaxTime: 1.2, // s, the canopy opens even if the hop is still rising
  minDeployClearance: 8, // m from feet to ground for a mid-air deploy
  landClearance: 1.8, // m, closer ground stows the canopy onto the feet
  landArmMargin: 1.5, // m above landClearance before landing arms after a ground launch
  touchdownClearance: 0.2, // m, ground contact stows even before landing arms
  landArmTime: 3, // s of flight after which landing arms anyway
  cooldownTime: 180, // s, longest repack wait
  cooldownRatio: 3, // s of repack per s flown
  forwardSpeed: 9, // m/s, with sinkRate sets a 12:1 glide
  minSpeed: 2, // m/s
  sinkRate: 0.75, // m/s
  minSink: 0.2, // m/s
  diveSpeedBonus: 4, // m/s while W is held
  diveSinkBonus: 2.5, // m/s while W is held
  flareSpeedPenalty: 4, // m/s while S is held
  flareSinkReduction: 0.25, // m/s while S is held
  turnRate: 1.6, // rad/s
  controlLerp: 8, // per s toward the wanted velocity
  blockedSpeedShare: 0.3, // flying slower than this share of the wanted speed counts as pinned on a wall
  blockedTime: 0.2, // s pinned before turning away
  avoidTime: 1.2, // s spent turning away from a wall
  stuckTime: 2.5, // s pinned in a row before the canopy folds, for nooks it cannot turn out of
  avoidTurnRate: 2.4, // rad/s
  avoidSpeedShare: 0.35, // of the wanted speed while turning away
  bankAngle: 0.45, // rad at full turn input
  playerBankFactor: 0.4, // share of the bank applied to Inyo
  bankLerp: 5, // per s
  pitchAngle: 0.25, // rad while diving or flaring
  deployBlendTime: 0.5, // s from the fall velocity to the glide velocity
  canopyOpenTime: 0.55, // s
  canopyStowTime: 0.22, // s
  modelYawOffset: Math.PI, // the model faces -z, this turns it to the heading
  handBones: ['mixamorigLeftHand', 'mixamorigRightHand'],
  attach: {
    position: [0, 0.28, 0.25], // m from the midpoint of the hands
    rotation: [0.2, 0, 0], // rad
    scale: 1,
  },
  trail: {
    points: 48, // samples per wingtip ribbon
    lifetime: 0.9, // s
    width: 0.06, // m
    minSegment: 0.12, // m of tip travel before a new sample
    opacity: 0.85,
    lengthFadePow: 1.1, // higher gives a shorter visible tail
    speedFadeLow: 6, // m/s, slower shows no trail
    speedFadeHigh: 11, // m/s, faster shows the full trail
    speedFadeRate: 6, // per s
    headFade: 0.18, // share of the ribbon fading in behind the wingtip
    headWidth: 0.35, // width share right at the wingtip
    headTaper: 0.35, // share of the ribbon widening to full width
  },
} as const satisfies GliderConfig;
