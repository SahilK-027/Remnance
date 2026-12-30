import type { LoaderArt, ShrineLoaderEntries } from '../Types/loader';
import { SHRINE_KEYS } from './shrineKeys';

export const LOADER = {
  reveal: 0.9,
  readyDelay: 0.4,
  calm: { frame: 0.05, frames: 4, longest: 1.5 }, // it fades after this many frames in a row under this time, or after the longest wait
  tipEvery: 6.5,
  tipFade: 0.6,
  assetShare: 0.8, // of the bar, the rest is building the world and compiling shaders
  buildShare: 0.1,
} as const;

export const MAIN_LOADER = {
  builtAt: 0.84, // of the bar, reached once the world is built
  steps: { shaders: 0.5, draw: 0.15, maps: 0.1, outfits: 0.15, food: 0.1 }, // shares of what is left after that, 1 in all
  soundLabels: { on: 'Sound On', off: 'Sound Off' },
  tips: [
    'Open chests to find gear like the bow and paraglider.',
    `Find ${String(SHRINE_KEYS.perRegion)} keys in a region to open its shrine.`,
    'Complete a shrine to unlock the next region.',
    'Eat or cook food in the Inventory to get hearts back.',
    'Jump from high ground and press G to glide.',
    'Press E next to an injured wolf to tame it.',
    'When a paw marks an animal, press R to send Kiro after it.',
    'Swim 2 km in total and Shio the otter joins you.',
    'Press X to call Horo, your horse.',
    'With the bow out, press V to change arrows.',
    'Lightning arrows jump from one bat to the next.',
    'Complete the Red Shrine to get a sword, the Scarlet Saber.',
    'With a stick or sword out, click or press Y to hit.',
    'With the sword out, hold the click or Y and let go to spin.',
    'Kiro and Kuma protect you from enemies, but only you can defeat them.',
    'Reva can keep a group of bats busy for 20 seconds.',
  ],
} as const;

export const LOADER_ART = {
  base: '/assets/textures/loader/loader_',
  seasonal: {
    plate: 'plate',
    'foliage-left': 'foliage_left',
    'foliage-right': 'foliage_right',
    leaves: 'leaves',
    fog: 'fog',
  },
  shared: ['title', 'bird'],
  weather: { spring: null, rain: 'rain', autumn: null, winter: 'snow' },
} as const satisfies LoaderArt;

export const SHRINE_LOADERS = {
  blue: {
    name: 'BLUE SHRINE',
    trial: 'HIDDEN PATH TRIAL',
    tint: [79, 214, 224],
    tips: [
      'Use the terminal to see the safe path.',
      'A wrong tile sends you back to the start.',
    ],
  },
  red: {
    name: 'RED SHRINE',
    trial: 'ARCHERY TRIAL',
    tint: [235, 92, 70],
    tips: [
      'Wind pushes your arrows. Aim against it.',
      'Lava hurts you. Stay on the stone.',
    ],
  },
  green: {
    name: 'GREEN SHRINE',
    trial: 'MAZE TRIAL',
    tint: [134, 214, 96],
    tips: [
      'Remember the map. Press Z to look at it again.',
      'Poison pools hurt you. Stay away from them.',
    ],
  },
} as const satisfies ShrineLoaderEntries;

export const SHRINE_LOADER = {
  minShown: 1.2, // time after the reveal before the screen may lift, so a cached hall never flashes it
  leave: 0.45,
  tint: 0.6, // how much of the shrine's colour is painted over the watercolour
} as const;
