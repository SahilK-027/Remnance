import type { SpringPadsConfig } from '../Types/springPads';

export const SPRING_PADS = {
  launchHeight: 25, // m, apex above the pad
  launchForward: 6, // m/s toward the plate's open edge
  cooldown: 1.2, // s between launches of one pad
  scale: 1.6, // model units to m
  entryHeight: 0.2, // m, the plate's low edge above the ground, above the walk-up step
  tilt: 0.16, // rad, plate tip that opens the high edge over the coil
  padTurn: 0.2, // rad, plate yaw inside the pad
  plankThickness: 0.09, // model units
  slabPadding: 0.02, // m, collider half-thickness past the planks
  halfWidth: 0.525, // model units, plate half extent across the planks
  halfDepth: 0.55, // model units, plate half extent along the planks
  coilFoot: -0.3, // model units, buried below the ground
  squashTime: 0.12, // s, plate dips before the throw
  sinkDepth: 0.14, // model units
  releaseTime: 1.2, // s of damped wobble after the squash
  cullDistance: 260, // m
  animateDistance: 90, // m
  standDistance: 3.46, // m from the pad centre before the stand test runs
  standBelow: 0.35, // m below the top face that still counts as standing
  standAbove: 0.5, // m
  friction: 1.2,
  stoneRestitution: 0.05,
  stoneColor: [1.5, 1.55, 1.45], // lifts the plain rock texture to the moss-shaded world rocks
  fx: {
    duration: 1.6, // s
    leafCount: 16,
    leafGravity: 14, // m/s²
    ringColor: 0x9fd8ff,
    dustColor: 0xcfe3b8,
    leafColor: 0x9bcf5a,
  },
} as const satisfies SpringPadsConfig;
