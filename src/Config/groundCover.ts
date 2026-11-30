import type { GroundCoverConfig } from '../Types/groundCover';

export const GROUND_COVER = {
  tileSize: 56, // m, instance tile wrapped around the grass centre
  fadeRadius: 26, // m, plants grow out to this, fading over the last 30 %
  pushRadius: 1.1, // m, plants bend away from Inyo inside this
  deepForestThreshold: 0.15, // forest cover blue under which ferns can't grow
  kinds: {
    daisy: {
      model: 'daisyModel',
      define: 'KIND_DAISY',
      needsForest: false,
      deepOnly: false,
      show: 0.2, // share of instances drawn, set by the season
      patch: [0.035, 0.52, 0.72, 0.015], // noise 1/m, threshold low, high, stray density
      zone: [0.0025, 0.52, 0.72], // meadow zone noise 1/m, threshold low, high
      patchOffset: [0.011704753155751329, 0.06195825758901384],
      colorNoise: 0.012, // 1/m
      sway: 0.06, // m of tip sway at full wind
      fitGrass: 1.05, // top height as a share of the local grass
      fitAdd: 0.04, // m above it
      petalMix: 0.12, // yellow share inside a clump
      colors: {
        stem: 0x4f8a2a,
        petalA: 0xf7f5ec,
        petalB: 0xf6d34a,
        petalC: 0xf6a6cc,
        petalD: 0xffffff,
        center: 0xf0b428,
      },
    },
    carpet: {
      model: 'carpetModel',
      define: 'KIND_CARPET',
      needsForest: false,
      deepOnly: false,
      show: 0.15,
      patch: [0.045, 0.55, 0.75, 0.01],
      zone: [0.0021, 0.55, 0.75],
      patchOffset: [0.8875248715950933, 0.12671150246791343],
      colorNoise: 0.012,
      sway: 0.03,
      fitGrass: 0.9,
      fitAdd: 0.03,
      petalMix: 0,
      colors: {
        stem: 0x4f8a2a,
        petalA: 0x5aa6f2,
        petalB: 0xf6d23c,
        petalC: 0xa98ae6,
        petalD: 0xf08cbe,
        center: 0xfff2b0,
      },
    },
    herb: {
      model: 'herbModel',
      define: 'KIND_HERB',
      needsForest: false,
      deepOnly: false,
      show: 0.3,
      patch: [0.04, 0.45, 0.6, 0],
      zone: [0, 0, 1],
      patchOffset: [0.0937514438046495, 0.6964803814646975],
      colorNoise: 0.03,
      sway: 0.08,
      fitGrass: 0,
      fitAdd: 0,
      petalMix: 0,
      colors: {
        stem: 0x4f8a2a,
        petalA: 0x6f7ff0,
        petalB: 0xe27ab4,
        petalC: 0xffffff,
        petalD: 0xffffff,
        center: 0xffd040,
      },
    },
    leafy: {
      model: 'leafyModel',
      define: 'KIND_LEAFY',
      needsForest: true,
      deepOnly: false,
      show: 1,
      patch: [0.06, 0.42, 0.55, 0],
      zone: [0, 0, 1],
      patchOffset: [0.7066340673963153, 0.9631432655647265],
      colorNoise: 0.03,
      sway: 0.03,
      fitGrass: 0,
      fitAdd: 0,
      petalMix: 0,
      colors: {
        stem: 0x3b7a2e,
        petalA: 0xffffff,
        petalB: 0xffffff,
        petalC: 0xffffff,
        petalD: 0xffffff,
        center: 0xffd040,
      },
    },
    fern: {
      model: 'fernModel',
      define: 'KIND_FERN',
      needsForest: true,
      deepOnly: true,
      show: 1,
      patch: [0.05, 0.3, 0.5, 0],
      zone: [0, 0, 1],
      patchOffset: [0.33904512141343324, 0.0609904714070704],
      colorNoise: 0.03,
      sway: 0.04,
      fitGrass: 0,
      fitAdd: 0,
      petalMix: 0,
      colors: {
        stem: 0x3f7a2a,
        petalA: 0xffffff,
        petalB: 0xffffff,
        petalC: 0xffffff,
        petalD: 0xffffff,
        center: 0xffd040,
      },
    },
  },
} as const satisfies GroundCoverConfig;
