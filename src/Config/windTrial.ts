import type { WindTrialConfig } from '../Types/windTrial';

export const WIND_TRIAL = {
  passScore: 75,
  arrows: [4, 3, 3],
  ringScores: [10, 8, 6, 4, 2],
  mark: { marker: 'archer_mark', radius: 2.4 },
  minShotDistance: 15,
  driftPerWind: 0.26,
  band: [4.4, 6.4], // rolls span about 4.1 to 7.6, median 5.9
  rolls: 40,
  turnChance: 0.7,
  gustStep: 1,
  windEase: 1.4,
  shotTimeout: 5,
  rounds: [
    {
      marker: 'target_1',
      x: 5,
      y: [4.4, 5.8],
      radius: 1.4,
      wind: [2, 4],
      chain: 'chain_target_1',
      pennant: 'pennant_target_1',
    },
    {
      marker: 'target_2',
      x: 6,
      y: [5.6, 7.6],
      radius: 1.6,
      wind: [4, 6.5],
      chain: 'chain_target_2',
      pennant: 'pennant_target_2',
    },
    {
      marker: 'target_3',
      x: 5,
      y: [10.2, 11.6], // clears the raised bridge leaf
      radius: 1.9,
      wind: [5.5, 8],
      chain: 'chain_target_3',
      pennant: 'pennant_target_3',
    },
  ],
  target: {
    bob: 0.05,
    bobSpeed: 1.1,
    rim: 0.15,
    hitSlots: 4,
    colors: {
      rings: [0xe8d82e, 0xe0483c, 0x46c8e0, 0x3a3a3a, 0xe6e6e6], // archery face: gold, red, blue, black, white
      rim: 0xd8d8d8,
      hit: 0xfff2c8,
    },
  },
  rack: {
    x: [-4.6, 4.6],
    y: 1.81, // the nock ends touch the top rail and the points rest in the lower one
    z: 18.56,
    spacing: 0.18,
    perRack: 7,
  },
  chains: {
    ceiling: 24.05,
    lowerTime: 2.2,
    swing: 0.6,
    swingRate: 2.2,
  },
  fans: {
    list: [
      {
        side: 1,
        marker: 'fan_left',
        blades: 'fan_prop_left_blades',
        gears: ['fan_prop_left_gear_1', 'fan_prop_left_gear_2'],
      },
      {
        side: -1,
        marker: 'fan_right',
        blades: 'fan_prop_right_blades',
        gears: ['fan_prop_right_gear_1', 'fan_prop_right_gear_2'],
      },
    ],
    spin: 0.9,
    gearRatio: [-0.6, 0.35],
    spinEase: 1.2,
    reach: 5,
    width: 5,
    push: 0.6,
  },
  windLines: {
    count: 16,
    strands: [1, 2],
    color: 0xd89a88,
    fullWind: 7,
    interval: [0.22, 0.8],
    mouth: 4,
    length: 38,
    spread: 3,
    floor: 2,
    sink: 0.5,
    thickness: 0.28,
    opacity: 0.6,
    duration: 2.8,
  },
  terminal: {
    marker: 'prop_terminal',
    reach: 2.2,
    ring: { radius: 1.3, lift: 0.04, color: 0xff6a5a },
    prompts: {
      ready: 'Start the trial',
      running: 'Start over',
      failed: 'Try again',
    },
    colors: {
      ready: 0xff6a5a,
      running: 0xff8a6a,
      shift: 0xff8a6a,
      failed: 0xff4a3a,
      passed: 0xffd76e,
    },
  },
} as const satisfies WindTrialConfig;
