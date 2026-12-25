import type { ScareConfig } from '../Types/animals';

export const SCARE = {
  time: 3,
  fireShare: 1.3,
  radius: {
    rabbits: 12,
    pronghorns: 18,
    herons: 18,
    critters: 6,
    koi: 4,
  },
} as const satisfies ScareConfig;
