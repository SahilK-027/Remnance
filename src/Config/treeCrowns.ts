import type { CrownPalette, TreeCrownsConfig } from '../Types/treeCrowns';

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
  autumn: {
    shadow: [0.5, 0.12, 0.0],
    mid: [1.2, 0.46, 0.03],
    highlight: [1.75, 0.88, 0.08],
  },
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
  autumn: {
    shadow: [0.4, 0.04, 0.0],
    mid: [1.1, 0.18, 0.02],
    highlight: [1.7, 0.5, 0.08],
  },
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
    shadow: [0.18, 0.1, 0.02],
    mid: [0.4, 0.28, 0.05],
    highlight: [0.62, 0.45, 0.1],
  },
  winter: {
    shadow: [0.11, 0.16, 0.12],
    mid: [0.32, 0.42, 0.34],
    highlight: [0.72, 0.82, 0.74],
  },
};

const BIRCH_SNOW: CrownPalette = {
  ...BIRCH_CLASSIC,
  winter: {
    shadow: [0.56, 0.63, 0.72],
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
  autumn: {
    shadow: [0.5, 0.14, 0.0],
    mid: [1.15, 0.42, 0.03],
    highlight: [1.7, 0.85, 0.08],
  },
  winter: {
    shadow: [0.72, 0.79, 0.9],
    mid: [0.97, 0.99, 1.04],
    highlight: [1.18, 1.22, 1.28],
  },
};

const APPLE_SNOW: CrownPalette = {
  ...APPLE_FROST,
  winter: {
    shadow: [0.62, 0.68, 0.76],
    mid: [0.94, 0.95, 0.97],
    highlight: [1.18, 1.2, 1.23],
  },
};

const APPLE_CRIMSON: CrownPalette = {
  ...APPLE_FROST,
  autumn: {
    shadow: [0.42, 0.02, 0.02],
    mid: [1.15, 0.08, 0.05],
    highlight: [1.65, 0.3, 0.12],
  },
  winter: {
    shadow: [0.5, 0.56, 0.68],
    mid: [0.86, 0.91, 0.99],
    highlight: [1.15, 1.19, 1.27],
  },
};

const CHERRY: CrownPalette = {
  spring: {
    shadow: [0.75, 0.15, 0.28],
    mid: [1.7, 0.5, 0.65],
    highlight: [1.9, 1.1, 1.2],
  },
  rain: {
    shadow: [0.02, 0.05, 0.03],
    mid: [0.12, 0.18, 0.07],
    highlight: [0.21, 0.29, 0.11],
  },
  autumn: {
    shadow: [0.5, 0.14, 0.0],
    mid: [1.15, 0.42, 0.03],
    highlight: [1.7, 0.85, 0.08],
  },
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
  shadowStep: 6, // m Inyo moves before the shadow-casting crowns are picked again
  shake: {
    radius: 3.5, // m around the hit where crown leaves shake
    amount: 0.32, // m, leaf swing at the hit
    rate: 26, // rad/s
    decay: 4, // 1/s, how fast the swing dies down
    life: 1.4, // s until the shake ends
    repeatGap: 0.3, // s: a second hit this soon nearby rustles nothing more
    repeatReach: 2, // m
  },
  dropAfter: 0.7, // s after a fade-out starts that the crown leaves the drawn list
  palettes: [
    null,
    null,
    [BIRCH_CLASSIC, BIRCH_SHOWY, UNDERSTORY, BIRCH_SNOW],
    [APPLE_FROST, APPLE_SNOW, APPLE_CRIMSON],
    [CHERRY],
  ],
} as const satisfies TreeCrownsConfig;
