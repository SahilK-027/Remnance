import type { AuroraConfig } from '../Types/celestial';

export const AURORA = {
  intensity: 1,
  speed: 2,
  timeRate: 0.06, // rad of band rotation per s at speed 1
  fadeIn: 5, // s
  fadeOut: 3, // s
} as const satisfies AuroraConfig;
