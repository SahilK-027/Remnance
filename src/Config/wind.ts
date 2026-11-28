import type { WindConfig } from '../Types/wind';

export const WIND = {
  speed: 6, // m/s, constant until the wind system
  direction: [-Math.SQRT1_2, Math.SQRT1_2], // x, z, normalised
  gust: 0, // 0 to 1, no gusts until the wind system
  timeWrap: 200 * Math.PI, // s, keeps sin() precise; a multiple of every sway wave
} as const satisfies WindConfig;
