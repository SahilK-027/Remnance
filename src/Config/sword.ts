import type { SwordConfig } from '../Types/sword';

export const SWORD = {
  clips: {
    cut1: 'sword_cut_1',
    cut2: 'sword_cut_2',
    cut3: 'sword_cut_3',
    coil: 'sword_coil',
    coilRun: 'sword_coil_run',
    coilLeft: 'sword_coil_left',
    coilLow: 'sword_coil_low',
    strain: 'sword_strain',
    spin: 'sword_spin',
    hold: 'sword_hold',
    carry: 'sword_carry',
  },
  bones: {
    hips: 'mixamorigHips',
    spine: 'mixamorigSpine',
    hand: 'mixamorigRightHand',
    legs: [
      'mixamorigLeftUpLeg',
      'mixamorigLeftLeg',
      'mixamorigLeftFoot',
      'mixamorigLeftToeBase',
      'mixamorigRightUpLeg',
      'mixamorigRightLeg',
      'mixamorigRightFoot',
      'mixamorigRightToeBase',
    ],
    arm: [
      'mixamorigRightShoulder',
      'mixamorigRightArm',
      'mixamorigRightForeArm',
    ],
  },
  wield: {
    seat: {
      position: [0.0113, 0.0154, 0.0211],
      rotation: [-3.1416, -1.5363, -2.7138],
      scale: 0.52,
    },
    power: 1,
    shove: 1,
    canSpin: true,
    sounds: {
      draw: 'sword_draw',
      swing: 'sword_swing',
      heavy: 'sword_heavy',
      spin: 'sword_spin',
      hit: 'sword_hit',
    },
  },
  cuts: [
    {
      clip: 'cut1',
      next: 0.43,
      length: 0.433,
      coil: 'coilLeft',
      hit: {
        from: 0.2,
        to: 0.37,
        ahead: 0.75,
        radius: 0.75,
        hits: 0.667,
        shove: 2.5,
      },
    },
    {
      clip: 'cut2',
      next: 0.43,
      length: 0.433,
      coil: 'coilLow',
      hit: {
        from: 0.19,
        to: 0.34,
        ahead: 0.75,
        radius: 0.75,
        hits: 0.667,
        shove: 2.5,
      },
    },
    {
      clip: 'cut3',
      next: 0.6,
      length: 0.733,
      coil: 'coilLeft',
      hit: {
        from: 0.32,
        to: 0.5,
        ahead: 0.4,
        radius: 1.15,
        hits: 0.667,
        shove: 5,
      },
    },
  ],
  blade: { low: 0.46, high: 1.24 }, // heights over her feet the blade passes in every cut, so it misses rabbits, crabs and turtles
  lock: { within: 3.3, keep: 0.2 }, // the red arrow, measured: the first cut lands from here on a wolf that does not jump away
  aim: {
    within: 8, // the nearest wolf this close is turned to and stepped at
    arc: 1.9, // either side of where she runs, so running away from a wolf still works
    close: 2.2, // closer than this the arc does not count
    keep: 1.5, // how much nearer the wolf under attack counts, so a combo stays on it
    heightGap: 2.5,
    batWithin: 4,
    stop: 1.15, // from the wolf's middle she steps up to
    speed: 9,
    leastSpeed: 1, // slower than this she only turns
  },
  tapTime: 0.18, // a longer press winds up a spin; cut 1 still holds the blade back until here, so no cut shows first
  chainGrace: 0.35, // after a cut a press still carries the combo on
  swingLead: 0.1, // how long before the blade lands its swing is heard, the recordings take this long to swell
  cutFade: 0.1,
  coilFade: 0.1,
  coilReady: { coil: 0.6, coilRun: 0.45, coilLeft: 0.65, coilLow: 0.7 }, // letting go sooner spins once this is reached
  spin: {
    length: 1.1,
    travelLength: 0.5,
    next: 0.55,
    fade: 0.12,
    cost: 50,
    restTime: 1.5,
    airCoil: 0.3, // wind-up before the spin in a jump
    airTime: 0.3, // least time left in a jump for the spin to fit in it
    hit: {
      from: 0.08,
      to: 0.42,
      ahead: 0,
      radius: 1.35,
      hits: 1.334,
      shove: 6,
    },
  },
  pace: {
    cut: 0.65,
    sprintCut: 0.8, // of the run, she drops out of the sprint to cut
    coil: 0.94,
    leap: 1.35,
    leapTime: 0.3,
    land: 0.92,
    landTime: 0.53,
    leapLegs: 0.65, // one stride of the run stretched over the leap
    tiredCut: 0.7,
  },
  lean: {
    coil: 0.05,
    leap: 0.28,
    bank: 0.1,
    until: 0.35, // time in the spin when she straightens up again
    rate: 11,
  },
  pose: {
    raiseTime: 0.13,
    lowerTime: 0.4,
    legsTime: 0.15,
    gripTime: 0.12,
    loose: 0.6, // share of the arm's run swing given up to the idle arm while carrying
    coilTurn: 0.6, // share of the coil's hip turn kept while her legs run
    turnTime: 0.1,
    tuck: 0.35, // share of the clip's own legs in a spin on the move
  },
  stowAfter: 10,
} as const satisfies SwordConfig;
