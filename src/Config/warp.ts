import type { WarpConfig } from '../Types/warp';

export const WARP = {
  glow: 0.25,
  out: 0.55,
  trail: 0.45,
  in: 0.6,
  fade: 0.5,
  sparks: 140,
  sparkSize: { from: 0.07, to: 0.015 },
  sparkLife: { min: 0.8, range: 0.8 },
  rates: { out: 130, trail: 170, in: 110 },
} as const satisfies WarpConfig;
