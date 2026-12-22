export const LAYERS = {
  ripple: 3, // cut into the toon ripple mask, never drawn on screen
  groundProbe: 4, // terrain tiles only, read by the landing dust colour probe
  reflection: 5, // drawn into the water mirror
  heat: 6, // warm bodies and the lights, drawn alone for the scope's heat view
} as const;
