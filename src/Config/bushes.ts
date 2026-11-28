import type { BushesConfig } from '../Types/bushes';

export const BUSHES = {
  activeRadius: 70, // m, clusters nearer than this are drawn
  unloadMargin: 20, // m, unloads past sqrt(activeRadius² + unloadMargin²)
  minMove: 0.5, // m Inyo moves before the next streaming pass
  gridCellSize: 40, // m
  colors: {
    shadow: 0x011c01,
    mid: 0x254207,
    highlight: 0x47660a,
  },
  colorVariation: 0.15, // ± share of brightness from the variation mask
  variationTiling: 50, // times the mask repeats across the island
} as const satisfies BushesConfig;
