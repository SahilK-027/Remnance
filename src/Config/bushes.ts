import type { BushesConfig } from '../Types/bushes';

export const BUSHES = {
  lift: 0.1,
  activeRadius: 70,
  farRadius: 240, // seen from high up in the boat opening
  unloadMargin: 20,
  minMove: 0.5,
  gridCellSize: 40,
  shadowRadius: 20, // m, bushes farther from Inyo never reach the 14 m shadow box (12 m ground reach at 45°, plus the 4 m step), so the shadow pass skips them
  shadowStep: 4,
  colors: {
    shadow: 0x011c01,
    mid: 0x254207,
    highlight: 0x47660a,
  },
  // for bushes and tree crowns: place on the shadow to highlight ramp, 0 to 1
  light: {
    middle: 0.48,
    sky: 0.3, // added on leaves facing up, taken away on leaves facing down
    sun: 0.2, // the same, toward and away from the sun
    card: 0.24, // from the bottom to the top of one leaf card
    variety: 0.08, // each leaf card is up to this much lighter or darker
  },
  colorVariation: 0.15,
  variationTiling: 50,
  wind: {
    breezeScale: 1.2, // fine flutter noise frequency
    squallScale: 0.3, // slow sway noise frequency
  },
  push: {
    radius: 2,
    strength: 0.175,
    velocitySmoothing: 0.1,
  },
} as const satisfies BushesConfig;
