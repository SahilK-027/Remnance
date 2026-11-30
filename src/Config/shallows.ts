import type { ShallowsConfig } from '../Types/shallows';

export const SHALLOWS = {
  stoneModels: ['rock3Model', 'rock4Model', 'rock5Model'],
  chunkSize: 24, // m per streaming chunk
  chunkReach: 2, // chunks loaded on each side of the focus chunk
  fadeEnd: 44, // m where instances have fully shrunk away
  colliderMinRadius: 0.3, // m; smaller stones stay walk-through unless they break the surface
  fadeStart: 0.7, // share of fadeEnd where shrinking starts
  stones: {
    color: 0xc9cdc6, // over the rock texture
    tintLow: [0.78, 0.8, 0.84], // per-instance colour range
    tintHigh: [1.1, 1.06, 0.98],
  },
  weeds: {
    tintLow: [0.82, 0.88, 0.8],
    tintHigh: [1.08, 1.1, 0.92],
    gradientPower: 1.15, // above 1 holds the root colour further up the stem
    swayAmount: 0.07, // m at the tip
    swaySpeed: 1.2, // on the water clock
    season: {
      spring: { base: 0x0f5a22, tip: 0xb4e04a },
      rain: { base: 0x1c4a38, tip: 0x8a9c4a },
      autumn: { base: 0x9a6a14, tip: 0xf2cf45 },
      winter: { base: 0x3d5a4a, tip: 0xa9c4b4 },
    },
  },
} as const satisfies ShallowsConfig;
