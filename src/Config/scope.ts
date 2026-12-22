import type { ScopeConfig } from '../Types/scope';
import { MARKERS } from './mainMap';

export const SCOPE = {
  zoom: { start: 4, min: 2, max: 10, bars: 10, smoothing: 0.2 },
  eyeHeight: 1.35,
  seatDrop: { horse: 0.64, boat: 0.32 },
  minPolar: 0.35,
  maxPolar: 2.6,
  coverIn: 0.12,
  coverOut: 0.22,
  range: 1200,
  rangeEvery: 0.15,
  pickAngle: 0.056, // the reticle brackets' half width
  toasts: {
    nothing: 'Nothing to mark here.',
    full: MARKERS.full,
  },
} as const satisfies ScopeConfig;
