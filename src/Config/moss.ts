import type { MossLookConfig } from '../Types/moss';

export const MOSS = {
  creepScale: 3, // 1/m, how often moss edges break into fingers
  creep: 0.35, // how far the fingers reach past a smooth edge
  grainScale: 12, // 1/m, pale dot frequency inside the moss
  grainLight: 0.45, // 0 to 1, how much a dot lifts toward the light paint
} as const satisfies MossLookConfig;
