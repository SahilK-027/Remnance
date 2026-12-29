import type { BoatConfig } from '../Types/boat';

export const BOAT = {
  position: [-67.5, 442.8], // on the beach where a new game lands
  startYaw: -2.9,
  scale: 1.35,
  modelYawOffset: Math.PI / 2, // hull length runs along model x, this turns +z to the bow
  interactRadius: 2.5,
  exitSideOffset: 1.9,
  acceleration: 3,
  maxSpeed: 5,
  reverseSpeedFactor: 0.5,
  drag: 0.8,
  turnRate: 1.1,
  minWaterDepth: 0.35,
  stopSpeed: 0.01,
  colliderWidthScale: 1.5, // widens the hull box so Inyo can't hug the sides
  hullFriction: 0.2,
  floatOffset: 0.6,
  bobAmplitude: 0.035,
  bobFrequency: 1.4,
  sitOffset: [0.08, -0.35, 0],
  seatYawOffset: 0,
  paddleStopDelay: 0.35,
  oarBone: 'mixamorigRightHand',
  oarGripOffset: [0, -0.55, 0], // m, slides the shaft so the grip sits on the pivot
  oarBladeTip: [0, 0.95, 0], // in the oar model
  oarPoseBlend: 0.25,
  oarHand: {
    position: [-0.49, -0.165, 0.75],
    rotation: [-2.05, -0.75, 2.25],
    scale: 0.6,
  },
  oarSeated: {
    position: [0.815, 0.1, -0.195],
    rotation: [-1.98, -0.2, -1.37],
    scale: 0.6,
  },
  oarRest: {
    position: [0.065, -0.12, 0.13],
    rotation: [1.64, -0.48, -1.16],
    scale: 0.6,
  },
} as const satisfies BoatConfig;
