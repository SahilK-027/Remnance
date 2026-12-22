import type { MossLookConfig } from '../Types/moss';

export const MOSS = {
  creepScale: 3, // 1/m, how often moss edges break into fingers
  creep: 0.35, // how far the fingers reach past a smooth edge
  grainScale: 12,
  grainLight: 0.45,
} as const satisfies MossLookConfig;
