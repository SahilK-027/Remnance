import type {
  CrownPalette,
  CrownRamp,
  TreeCrownsConfig,
} from '../Types/treeCrowns';

const GOLD_AUTUMN: CrownRamp = {
  shadow: [0.6, 0.17, 0.006],
  mid: [1.08, 0.52, 0.014],
  highlight: [1.6, 1.02, 0.08],
};

const AMBER_AUTUMN: CrownRamp = {
  shadow: [0.48, 0.1, 0.005],
  mid: [1.02, 0.35, 0.01],
  highlight: [1.45, 0.72, 0.05],
};

const ORANGE_AUTUMN: CrownRamp = {
  shadow: [0.4, 0.04, 0.004],
  mid: [1, 0.17, 0.008],
  highlight: [1.42, 0.42, 0.05],
};

const CRIMSON_AUTUMN: CrownRamp = {
  shadow: [0.1, 0.006, 0.018],
  mid: [0.62, 0.026, 0.055],
  highlight: [1.25, 0.15, 0.18],
};

const BIRCH_CLASSIC: CrownPalette = {
  spring: {
    shadow: [0.02, 0.1, 0.02],
    mid: [0.16, 0.32, 0.06],
    highlight: [0.38, 0.52, 0.13],
  },
  rain: {
    shadow: [0.02, 0.045, 0.025],
    mid: [0.11, 0.17, 0.07],
    highlight: [0.2, 0.27, 0.1],
  },
  autumn: GOLD_AUTUMN,
  winter: {
    shadow: [0.13, 0.19, 0.15],
    mid: [0.4, 0.5, 0.42],
    highlight: [0.82, 0.9, 0.84],
  },
};

const BIRCH_SHOWY: CrownPalette = {
  spring: {
    shadow: [0.01, 0.05, 0.01],
    mid: [0.08, 0.2, 0.04],
    highlight: [0.22, 0.36, 0.09],
  },
  rain: {
    shadow: [0.05, 0.065, 0.01],
    mid: [0.2, 0.23, 0.06],
    highlight: [0.38, 0.42, 0.13],
  },
  autumn: ORANGE_AUTUMN,
  winter: {
    shadow: [0.3, 0.2, 0.25],
    mid: [0.82, 0.62, 0.7],
    highlight: [1.08, 0.95, 1.0],
  },
};

const UNDERSTORY: CrownPalette = {
  spring: {
    shadow: [0.02, 0.08, 0.02],
    mid: [0.12, 0.24, 0.05],
    highlight: [0.26, 0.4, 0.1],
  },
  rain: {
    shadow: [0.02, 0.045, 0.03],
    mid: [0.1, 0.16, 0.075],
    highlight: [0.17, 0.25, 0.1],
  },
  autumn: {
    shadow: [0.3, 0.11, 0.008],
    mid: [0.78, 0.36, 0.02],
    highlight: [1.2, 0.7, 0.06],
  },
  winter: {
    shadow: [0.11, 0.16, 0.12],
    mid: [0.32, 0.42, 0.34],
    highlight: [0.72, 0.82, 0.74],
  },
};

const BIRCH_SNOW: CrownPalette = {
  ...BIRCH_CLASSIC,
  autumn: AMBER_AUTUMN,
  winter: {
    shadow: [0.32, 0.4, 0.54],
    mid: [0.93, 0.97, 1.0],
    highlight: [1.25, 1.28, 1.33],
  },
};

const APPLE_FROST: CrownPalette = {
  spring: {
    shadow: [0.02, 0.1, 0.02],
    mid: [0.18, 0.34, 0.07],
    highlight: [0.4, 0.54, 0.14],
  },
  rain: {
    shadow: [0.02, 0.05, 0.03],
    mid: [0.12, 0.18, 0.07],
    highlight: [0.21, 0.29, 0.11],
  },
  autumn: GOLD_AUTUMN,
  winter: {
    shadow: [0.4, 0.48, 0.64],
    mid: [0.97, 0.99, 1.04],
    highlight: [1.18, 1.22, 1.28],
  },
};

const APPLE_SNOW: CrownPalette = {
  ...APPLE_FROST,
  autumn: AMBER_AUTUMN,
  winter: {
    shadow: [0.36, 0.43, 0.56],
    mid: [0.94, 0.95, 0.97],
    highlight: [1.18, 1.2, 1.23],
  },
};

const APPLE_CRIMSON: CrownPalette = {
  ...APPLE_FROST,
  autumn: CRIMSON_AUTUMN,
  winter: {
    shadow: [0.32, 0.39, 0.53],
    mid: [0.86, 0.91, 0.99],
    highlight: [1.15, 1.19, 1.27],
  },
};

const CHERRY: CrownPalette = {
  spring: {
    shadow: [0.62, 0.12, 0.22],
    mid: [1.7, 0.5, 0.65],
    highlight: [1.9, 1.1, 1.2],
  },
  rain: {
    shadow: [0.02, 0.05, 0.03],
    mid: [0.12, 0.18, 0.07],
    highlight: [0.21, 0.29, 0.11],
  },
  autumn: CRIMSON_AUTUMN,
  winter: {
    shadow: [0.32, 0.2, 0.25],
    mid: [0.86, 0.62, 0.72],
    highlight: [1.12, 0.96, 1.02],
  },
};

export const TREE_CROWNS = {
  leavesPerCrown: 12,
  windMult: 2.2, // crown leaves sway this many times a ground bush
  levelShare: [1, 0.6, 0.35], // share of each tree's crowns kept at full, mid and far detail
  repackGap: 0.12, // s between rebuilds of the drawn list while clusters keep changing
  shadowRadius: 50, // m, crowns farther from Inyo never reach the 14 m shadow box: tallest top 21 m + 4.8 m crown + 12 m ground reach at 45° + 6 m step = 44 m
  shadowStep: 6,
  swayReach: 2.5, // m a leaf can leave its resting place in the strongest wind plus a hit
  viewSlack: 6, // m of extra crowns kept round the view, so small turns need no rebuild
  shake: {
    radius: 3.5,
    amount: 0.32,
    rate: 26,
    decay: 4, // 1/s, how fast the swing dies down
    life: 1.4,
    repeatGap: 0.3, // s: a second hit this soon nearby rustles nothing more
    repeatReach: 2,
  },
  dropAfter: 0.7,
  palettes: [
    null,
    null,
    [BIRCH_CLASSIC, BIRCH_SHOWY, UNDERSTORY, BIRCH_SNOW],
    [APPLE_FROST, APPLE_SNOW, APPLE_CRIMSON],
    [CHERRY],
  ],
} as const satisfies TreeCrownsConfig;
