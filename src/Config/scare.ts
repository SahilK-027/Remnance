import type { ScareConfig } from '../Types/animals';

export const SCARE = {
  time: 3, // how long a wild animal keeps away from an arrow or a fire
  arrow: { basic: 1, lightning: 2, fire: 3, poison: 3 }, // pets and wild animals run from one landing nearer than this
  fire: 5, // from the middle of a fire, about 3 past its flames
  pets: {
    flee: 3, // a flame nearer than this sends a pet running
    safe: 4.5, // how far from the flames it runs
    cryGap: 6, // least time between two frightened cries
    wary: 6, // past safe, so it waits there instead of walking back in
    runPast: 1.5, // how far beyond an arrow's reach it runs
    arrowTime: 2, // the longest it runs from one arrow
  },
} as const satisfies ScareConfig;
