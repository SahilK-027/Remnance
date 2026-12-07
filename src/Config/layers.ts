export const LAYERS = {
  ripple: 3, // cut into the toon ripple mask, never drawn on screen
  groundProbe: 4, // terrain tiles only, read by the landing dust colour probe
  reflection: 5, // drawn into the water mirror
} as const;
