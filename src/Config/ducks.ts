import type { DucksConfig } from '../Types/ducks';

export const DUCK_STATE = {
  float: 0,
  swim: 1,
  eat: 2,
  preen: 3,
  flap: 4,
  alert: 5,
  flee: 6,
  takeoff: 7,
  fly: 8,
  land: 9,
  dying: 10,
  dead: 11,
  gone: 12,
} as const;

export const DUCKS = {
  seed: 0x0d0c4,
  homes: [
    { x: -200, z: 334, size: 5 }, // Stillwater Vale
    { x: 186, z: 236, size: 4 },
    { x: -348, z: -170, size: 4 }, // Akane Hills
    { x: -336, z: 82, size: 3 },
    { x: 146, z: -372, size: 5 }, // Moss Woods
    { x: 272, z: 126, size: 4 },
  ], // open water, each at least 68 from every heron place
  size: { min: 1.32, range: 0.16 }, // × the model, larger than life like the heron and the koi
  rateSpread: 0.1,
  streaming: { activeRadius: 105, activeMargin: 15, animationRadius: 40 },
  water: {
    minDepth: 0.45,
    lookAhead: 1.8,
    borderMargin: 6,
    push: 0.16, // that keeps floating ducks from touching
    shove: { within: 0.77, speed: 1.4 }, // much stronger once they nearly do
  },
  raft: { spread: 5.5, roam: 16, stride: 8, space: 1.3 }, // a group keeps within spread of a middle that wanders within roam, stride at a time
  drift: { min: 16, range: 16 }, // time until the middle moves on
  floatTime: { min: 1, range: 2.6 },
  activities: [
    { state: 'swim', weight: 9 },
    { state: 'eat', weight: 2.4 },
    { state: 'preen', weight: 1.7 },
    { state: 'flap', weight: 0.5 },
    { state: 'float', weight: 0.7 },
  ],
  flapAfter: { preen: 0.35, land: 0.45, flee: 0.3 }, // chance to shake the wings out next
  copyChance: 0.3, // a duck joins in when a neighbour starts to preen or eat
  copyRadius: 3.5,
  swim: { speed: 0.65, turn: 1.3, ease: 1.6, sway: 0.05 },
  flee: {
    speed: 2.3,
    turn: 4,
    ease: 4,
    rethink: 0.35,
    reach: [0.7, 1.5, 3.5, 6],
    patience: 5,
  }, // patience: chased for longer, they fly
  callChance: 0.4,
  callGap: { min: 5, range: 8 },
  alarm: {
    gap: { min: 0.2, range: 0.4 }, // between two ducks crying out
    notice: 1.6,
    scatter: 6, // long enough to go on once they are in the air
  },
  wingBeats: { takeoff: [0.45, 0.93], fly: [0.1], land: [0.1, 0.63] }, // into each clip, where the wings push down
  alertRadius: { still: 7, walk: 15, sprint: 26 },
  fleeRadius: { still: 4, walk: 10, sprint: 18 },
  flyRadius: { still: 1.8, walk: 5, sprint: 11 },
  reaction: { min: 0.1, range: 0.6 },
  wariness: { min: 0.8, range: 0.4 }, // × each radius per duck, so they notice her one by one
  watchTime: { min: 1.6, range: 2.4 }, // how long it stares at her before it moves off
  ignoreTime: { min: 7, range: 9 }, // then it only minds her again this much later, or when she comes closer
  retreat: 6, // the group's middle moves this far from her
  farShare: 1.2, // × the alert radius, a fleeing duck beyond it calms down on its own
  rejoin: 16, // left this far behind, a duck flies back to its group
  retry: 1.5, // between two searches for somewhere to fly to
  calmTime: 3.5,
  calmRate: 0.6,
  stay: { min: 150, range: 200 }, // time until the whole group flies somewhere else unprompted
  landing: {
    reach: 110, // from their home, so a group stays in its part of the land
    nearest: 26, // to where they are
    step: 7, // between the spots tried when the map loads
    maxDepth: 3.4, // rivers and lakes, never the sea
    room: 6,
    borderMargin: 12,
    crossMargin: 4, // kept from a border along the whole way
    clearance: 24, // from whatever scared them
    finalWay: 13, // before the spot, better all over water
    maxClimb: 15, // ground higher than this over the water is flown around
  },
  takeoffDelay: { min: 0.08, range: 0.34 },
  haste: { calm: 1, scared: 1.2 },
  takeoff: {
    speed: 4.2,
    runFrom: 0.13,
    runUntil: 0.87,
    liftAt: 0.43,
    lift: 1.02,
  },
  flight: {
    speed: 9.5,
    speedSpread: 0.8,
    height: 7.5,
    heightSpread: 1.8,
    turnRate: 1.5,
    bank: 0.45, // of roll per rad/s of turn
    acceleration: 4,
    climb: { up: 3.4, down: 2.8, ease: 3, gain: 1.5 },
    slope: 0.24, // height lost per metre on the way down to the water
    lookAhead: 12,
    clearance: 2.5,
    floor: 0.6, // never lower than this over land
    maxRise: 4.6, // it can be lifted or lowered by the land under it
    glide: 0.25, // speed kept per metre left, on top of the landing speed
  },
  touchdown: { speed: 4.4, height: 0.75, brakeFrom: 0.47, brakeUntil: 1.53 },
  fade: 0.22,
  joinFade: 0.07, // between clips made to meet in the same pose
  hitRadius: 0.42,
  bladeRadius: 0.48,
  centreLift: 0.17,
  arrowSeatDepth: 0.16,
  gravity: 9.8,
  plunge: { depth: 0.12, sink: 2.4, rate: 6.5, speed: 4.6 }, // how a falling body bobs, in full at this fall speed
  bob: { height: 0.006, rate: 2.4, roll: 0.045, pitch: 0.03 },
  landLift: 0.22, // the dead pose floats this far under its own origin
  corpseTime: 120,
  respawnTime: 90,
  respawnMinDistance: 60,
  collectRadius: 3,
  foam: {
    range: 55, // further away ducks make no foam
    tail: {
      every: 0.42,
      back: 0.14,
      radius: 0.119,
      speed: 0.14,
      width: 0.0119,
      life: 1.5,
      arc: 1.25,
    },
    kick: {
      every: 0.12,
      back: 0.28,
      churn: { radius: 0.105, width: 0.0196, life: 0.45 },
      drops: {
        count: 3,
        out: [0.05, 0.4],
        up: [0.5, 1.4],
        size: [0.0036, 0.0084],
        ring: 0.056,
      },
      carry: 0.35,
    },
    flap: {
      beats: [0.6, 0.9, 1.2, 1.5],
      side: 0.364,
      drops: {
        count: 11,
        out: [0.2, 1],
        up: [0.5, 1.6],
        size: [0.0036, 0.0096],
        ring: 0.098,
      },
      ring: { radius: 0.07, speed: 0.42, width: 0.0154, life: 0.6 },
      churn: { radius: 0.168, width: 0.0224, life: 0.5 },
      sit: { at: 1.95, size: 0.588, crown: 0.25, drops: 0.4 },
    },
    takeoff: {
      push: { at: 0.24, size: 0.868, crown: 0.6, drops: 0.8 },
      steps: [0.37, 0.47, 0.57, 0.67],
      step: {
        size: 0.504,
        shrink: 0.077,
        side: 0.098,
        back: 0.224,
        crown: 0.8,
        drops: 0.7,
      },
      carry: 0.8,
    },
    land: {
      skis: [0.6, 0.67, 0.73, 0.8],
      side: 0.07,
      ahead: 0.168,
      churn: { radius: 0.077, width: 0.0168, life: 0.6 },
      drops: {
        count: 6,
        out: [0.1, 0.6],
        up: [0.5, 1.5],
        size: [0.0036, 0.0096],
        ring: 0.028,
      },
      sit: { at: 0.87, size: 1.092, crown: 0.7, drops: 1 },
      bows: [0.93, 1.03, 1.13, 1.23],
      bow: { radius: 0.14, speed: 0.532, width: 0.0182, life: 0.9, arc: 1.9 },
      carry: 1,
    },
    eat: {
      ahead: 0.371,
      dip: { at: 0.4, size: 0.238, crown: 0.5, drops: 0.35 },
      nibbles: [0.63, 0.88, 1.13, 1.37],
      nibble: { radius: 0.063, speed: 0.182, width: 0.0105, life: 0.95 },
      drips: [1.93, 2.1, 2.3],
      drops: {
        count: 2,
        out: [0, 0.08],
        up: [-0.1, 0.1],
        size: [0.0036, 0.006],
        ring: 0.014,
      },
      dropHeight: 0.28, // of the bill over the water
      drip: {
        delay: 0.2,
        radius: 0.0168,
        speed: 0.126,
        width: 0.007,
        life: 0.6,
      },
    },
    fall: {
      wet: { size: 1.47, crown: 1.2, drops: 1.3 },
      calm: { size: 0.56, crown: 0.5, drops: 0.6 },
      rings: [0.55, 1],
      ring: { radius: 0.224, speed: 0.448, width: 0.0196, life: 1.2 },
    },
  },
} as const satisfies DucksConfig;
