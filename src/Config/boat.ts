import type { BoatConfig } from '../Types/boat';

export const BOAT = {
  position: [-37, 229], // xz moored on the Blue region's lake bank: 2 m deep water, 6 m from dry land, 14 m clear of the border
  startYaw: 2.03, // rad, bow out over the lake
  scale: 1.35,
  modelYawOffset: Math.PI / 2, // hull length runs along model x, this turns +z to the bow
  interactRadius: 2.5, // m
  exitSideOffset: 1.9, // m to starboard
  acceleration: 3, // m/s²
  maxSpeed: 5, // m/s
  reverseSpeedFactor: 0.5, // share of maxSpeed going backwards
  drag: 0.8, // per s, exponential
  turnRate: 1.1, // rad/s
  minWaterDepth: 0.35, // m, shallower water ahead stops the boat
  stopSpeed: 0.01, // m/s, slower with no input settles to rest
  colliderWidthScale: 1.5, // widens the hull box so Inyo can't hug the sides
  hullFriction: 0.2,
  floatOffset: 0.6, // m above the water level
  bobAmplitude: 0.035, // m
  bobFrequency: 1.4, // rad/s
  sitOffset: [0.08, -0.35, 0], // m from the seat marker, boat axes: x starboard, y up, z bow
  seatYawOffset: 0, // rad
  paddleStopDelay: 0.35, // s of no input before the paddle clip settles to sitting
  oarBone: 'mixamorigRightHand',
  oarGripOffset: [0, -0.55, 0], // m, slides the shaft so the grip sits on the pivot
  oarPoseBlend: 0.25, // s between the seated and paddling grips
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
  wake: {
    regionSize: 48, // m square covered by the trail map
    targetSize: 512, // texels per side, about 9 cm each
    sternOffset: 0.5, // m from the boat centre to the stamp
    stampRadius: 0.7, // m
    fadeTime: 0.75, // s for the opacity channel to fall to 1/e
    spreadSpeed: 0.35, // m/s per side the trail widens
    diffusion: 0.25, // per-frame blur share on the opacity channel
    yOffset: 0.15, // m above the water, over the toon ripples
    opacity: 0.5,
    foamScale: 2.8, // foam cells per m
    foamColor: '#c5d7da',
    fadeInRate: 2.5, // per s while speeding up
    fadeOutRate: 1.2, // per s while slowing down
  },
} as const satisfies BoatConfig;
