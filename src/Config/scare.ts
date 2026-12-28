import type { ScareConfig } from '../Types/animals';

export const SCARE = {
  time: 3, // how long a wild animal keeps away from an arrow or a fire
  arrow: { basic: 1, lightning: 2, fire: 3, poison: 3 }, // pets, Yuta and Kuma run from one landing nearer than this
  wild: {
    deer: { basic: 8, lightning: 14, fire: 11, poison: 9 },
    herons: { basic: 6, lightning: 11, fire: 9, poison: 7 },
    ducks: { basic: 6, lightning: 11, fire: 9, poison: 7 },
    rabbits: { basic: 5, lightning: 9, fire: 7, poison: 6 },
    critters: { basic: 2, lightning: 4, fire: 3.5, poison: 3 },
    koi: { basic: 2, lightning: 4, fire: 3, poison: 3 },
  }, // the same for wild animals, lightning is the loudest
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
