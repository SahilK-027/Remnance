import type { BushesConfig } from '../Types/bushes';

export const BUSHES = {
  lift: 0.1, // m a bush's centre sits above its ground
  activeRadius: 70, // m, clusters nearer than this are drawn
  unloadMargin: 20, // m, unloads past sqrt(activeRadius² + unloadMargin²)
  minMove: 0.5, // m Inyo moves before the next streaming pass
  gridCellSize: 40, // m
  shadowRadius: 20, // m, bushes farther from Inyo never reach the 14 m shadow box (12 m ground reach at 45°, plus the 4 m step), so the shadow pass skips them
  shadowStep: 4, // m Inyo moves before the shadow-casting bushes are picked again
  colors: {
    shadow: 0x011c01,
    mid: 0x254207,
    highlight: 0x47660a,
  },
  colorVariation: 0.15, // ± share of brightness from the variation mask
  variationTiling: 50, // times the mask repeats across the island
  wind: {
    breezeScale: 1.2, // fine flutter noise frequency
    squallScale: 0.3, // slow sway noise frequency
  },
  push: {
    radius: 2, // m around Inyo that leaves lean away from
    strength: 0.175,
    velocitySmoothing: 0.1, // share of the new speed taken per 60 fps frame
  },
} as const satisfies BushesConfig;
