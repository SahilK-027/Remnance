import type { SpringPadsConfig } from '../Types/springPads';

export const SPRING_PADS = {
  launchHeight: 25,
  launchForward: 6,
  cooldown: 1.2,
  scale: 1.6,
  entryHeight: 0.2, // the plate's low edge above the ground
  tilt: 0.16, // rad, plate tip that opens the high edge over the coil
  padTurn: 0.2,
  plankThickness: 0.09, // model units
  slabPadding: 0.02,
  halfWidth: 0.525, // model units, plate half extent across the planks
  halfDepth: 0.55, // model units, plate half extent along the planks
  coilFoot: -0.3, // model units, buried below the ground
  squashTime: 0.12, // s, plate dips before the throw
  sinkDepth: 0.14, // model units
  releaseTime: 1.2, // s of damped wobble after the squash
  cullDistance: 260,
  animateDistance: 90,
  standDistance: 3.46,
  navRadius: 1.4, // round the plate's middle, kept clear by animals on foot
  mountMargin: 0.8, // wider still for the routes of Horo and Kuma
  mountRadius: 1, // the same for Horo and Kuma, whose own size is added to it
  standBelow: 0.35,
  standAbove: 0.5,
  stepUp: 0.3, // the tallest edge Inyo walks up, so the raised side needs a jump
  friction: 1.2,
  stoneRestitution: 0.05,
  stoneColor: [1.5, 1.55, 1.45], // lifts the plain rock texture to the moss-shaded world rocks
  fx: {
    duration: 1.6,
    leafCount: 16,
    leafGravity: 14,
    ringColor: 0x9fd8ff,
    dustColor: 0xcfe3b8,
    leafColor: 0x9bcf5a,
  },
} as const satisfies SpringPadsConfig;
