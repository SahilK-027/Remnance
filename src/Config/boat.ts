import type { BoatConfig } from '../Types/boat';

const DEGREE = Math.PI / 180;

export const BOAT = {
  position: [-67.26, 443.77], // in the shallows off the beach where a new game lands
  formerSpawns: ['-67.5,442.8'], // earlier places it was moored, so boats saved then stay where they were left
  startYaw: -2.9,
  scale: 1.55,
  modelYawOffset: Math.PI / 2, // hull length runs along model x, this turns +z to the bow
  interactRadius: 2.8,
  exitSideOffset: 2.1,
  acceleration: 4,
  coasting: 0.55, // × acceleration, how fast it slows with the lever at rest
  maxSpeed: 6,
  reverseSpeedFactor: 0.5,
  turnRate: 1.25,
  turnEase: 4,
  minWaterDepth: 0.4, // under the ends, the middle and both wheels, which reach down to 0.35
  draft: 0.14, // a saved boat with less water than this under a wheel goes back to the landing beach
  collider: { half: [0.72, 0.33, 1.48], centreY: -0.33, friction: 0.2 }, // covers the wheels, open above the rim
  hull: {
    outline: [
      [-0.68, 0.05],
      [-0.65, 0.059],
      [-0.6, 0.1],
      [-0.55, 0.146],
      [-0.5, 0.19],
      [-0.45, 0.215],
      [-0.4, 0.226],
      [-0.35, 0.239],
      [-0.3, 0.259],
      [-0.25, 0.279],
      [-0.2, 0.294],
      [-0.15, 0.309],
      [-0.1, 0.325],
      [0, 0.334],
      [0.1, 0.337],
      [0.2, 0.33],
      [0.25, 0.323],
      [0.3, 0.307],
      [0.35, 0.291],
      [0.4, 0.278],
      [0.45, 0.258],
      [0.5, 0.238],
      [0.55, 0.217],
      [0.6, 0.187],
      [0.65, 0.157],
      [0.7, 0.127],
      [0.75, 0.09],
      [0.78, 0.05],
    ], // outer planks at the lid's height, bow to stern, in the model
    lidHeight: -0.12, // just under the rim, so even a high wave stays below it
    tuck: 0.014, // the lid ends inside the planks
    clear: 0.05, // the drops keep this far from the planks
    widen: 1.06, // the rim stands out this much more
  },
  eyes: {
    position: [-0.755, 0.275, 0.066], // painted on the left of the head, in the model
    size: [0.064, 0.044],
    color: 0xe0123f,
    coreColor: 0xffb3c6, // the hot middle of the eye
    glow: 0.55, // all of these at full night, none by day
    spill: 0.2,
    spillReach: 0.12,
    halo: 0.18,
    haloSize: 0.22,
    renderOrder: 3,
  },
  floatOffset: 0.53,
  bobAmplitude: 0.021,
  bobFrequency: 1.4,
  lean: {
    perSpeed: 0.006,
    most: 0.03,
    inTurn: 0.03,
    sway: 0.008,
    swayRate: 1.1,
  },
  lever: {
    stop: -4 * DEGREE,
    go: 10 * DEGREE,
    back: -21 * DEGREE,
    stiffness: 150,
    damping: 17,
    takeTime: 0.3,
    leaveTime: 0.6,
    letGoAfter: 3.5, // at rest this long before her hand goes back to her lap
  },
  wheels: { radius: 0.312, slip: 0.8, pushSpin: 0.5, turnSpin: 1.3, rate: 5 },
} as const satisfies BoatConfig;
