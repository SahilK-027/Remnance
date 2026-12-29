import type {
  BoatArcherConfig,
  BoatMapConfig,
  BoatRiderConfig,
} from '../Types/boat';

const DEGREE = Math.PI / 180;

export const BOAT_RIDER = {
  seatHeight: 0.262, // her seat over her feet in the sitting clip
  seatAhead: -0.02,
  floor: 0.381, // below the bench
  feet: { apart: 0.078, ahead: 0.33, ankle: 0.085 },
  grip: {
    up: 0.31, // along the handle in the model, middle of the rope
    in: 0.02,
    palm: 0.034,
    side: 0.034,
    elbow: 32 * DEGREE,
    twist: 30 * DEGREE,
    thumb: [40 * DEGREE, 45 * DEGREE, 30 * DEGREE],
    curl: [58 * DEGREE, 62 * DEGREE, 40 * DEGREE],
  },
  lap: {
    along: 0.6, // share of the way from hip to knee
    back: 0.04,
    up: 0.086,
    out: 0.004,
    inward: 12 * DEGREE,
    curl: [10 * DEGREE, 14 * DEGREE, 12 * DEGREE],
  },
  breath: { rate: 0.27, chest: 1.7 * DEGREE, head: 0.8 * DEGREE },
} as const satisfies BoatRiderConfig;

export const BOAT_MAP = {
  width: 0.33,
  height: 0.208,
  wave: { from: 0.05, full: 0.2, droop: 0.012, ripple: 0.006 }, // flat up to `from` her fingers, so the sheet stays in the gap
  place: { ahead: 0.27, up: -0.06, aside: 0.04, tilt: 1.05, turn: 0.3 }, // from the middle of her shoulders
  hold: { x: -0.46, y: -0.2 }, // the held point, shares of the sheet from its middle
  fingersAlong: 1.0466, // how her fingers run across the sheet
  gap: {
    turn: 1.84945,
    lean: -0.37272,
    along: 0.0089647,
    edge: 0.031,
    side: 0.0027371,
  }, // between thumb and fingers, in the left hand bone and its own scale
  elbow: 0.0115,
  forearmShare: 0.5, // of the hand's twist
  body: { spine: -0.03, neck: 0.06, head: { down: 0.2, aside: 0.1 } },
  fingers: [
    { bone: 'Index1', turn: [0.28706, 0.00107, 0.25092, 0.92446] },
    { bone: 'Index2', turn: [0.11429, 0.02829, 0.16084, 0.97992] },
    { bone: 'Index3', turn: [0.34926, -0.16529, 0.18458, 0.90367] },
    { bone: 'Thumb1', turn: [-0.35124, 0.54423, 0.22715, 0.72722] },
    { bone: 'Thumb2', turn: [0.20551, 0.20638, 0.02528, 0.9563] },
    { bone: 'Thumb3', turn: [-0.01819, -0.01155, -0.02999, 0.99931] },
  ],
  backTint: [1, 0.72, 0.46], // linear, plain old paper
} as const satisfies BoatMapConfig;

export const BOAT_ARCHER = {
  floor: -0.574, // the boards between the bench and the bow, from the boat's origin
  ahead: 0.18,
  aimYaw: -0.028,
  aimPitch: 0.023,
  bend: 1.5, // × the aim's pitch, shared by the spine bones
  turnRate: 4.5,
  turnEase: 14,
  lookBeyond: 0.9, // off the camera's way before she turns with the bow down
  riseTime: 0.95,
  lean: 0.75, // her back folds forward while she gets up
  holdBowFrom: 0.45, // share of the way up when the bow is in her hand
  sitWithin: 0.12,
  step: { time: 0.24, lift: 0.05 },
  room: { ahead: 0.19, apart: 0.15 },
  boot: { toe: 0.15, heel: 0.05, half: 0.07 },
  boards: [
    [-0.46, 0.266],
    [-0.34, 0.296],
    [-0.11, 0.308],
    [0.11, 0.296],
    [0.23, 0.266],
    [0.34, 0.234],
    [0.46, 0.162],
    [0.57, 0.107],
  ],
  narrowest: 0.1,
} as const satisfies BoatArcherConfig;
