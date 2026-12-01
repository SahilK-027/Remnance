import type { ButterfliesConfig } from '../Types/insects';

export const BUTTERFLIES = {
  activeRadius: 60, // m, flower clusters nearer than this have their butterflies drawn
  unloadMargin: 15, // m, unloads past sqrt(activeRadius² + unloadMargin²)
  minMove: 0.5, // m Inyo moves before the next streaming pass
  gridCellSize: 30, // m
  scare: {
    radius: 4, // m from a butterfly's flight centre
    rise: 1, // fear per s toward 1
    fall: 0.6, // fear per s toward 0
    height: 1.5, // m climbed at full fear
    distance: 2.5, // m fled from Inyo at full fear
  },
  flapAngle: 0.8, // rad, wing tip swing each side
  lift: 0.35,
  hiddenSeasons: ['rain'],
  whiteSeasons: ['winter'],
  // h, s, l of the wing, then of its markings
  palettes: [
    [0.07, 0.75, 0.82, 0.05, 0.35, 0.35], // peach
    [0.14, 0.8, 0.82, 0.1, 0.3, 0.3], // butter
    [0.4, 0.5, 0.8, 0.45, 0.35, 0.35], // mint
    [0.57, 0.65, 0.82, 0.6, 0.4, 0.38], // baby blue
    [0.74, 0.5, 0.82, 0.75, 0.35, 0.4], // lavender
    [0.93, 0.65, 0.84, 0.95, 0.4, 0.42], // pink
    [0.8, 0.45, 0.8, 0.0, 0.0, 0.95], // lilac
    [0.02, 0.7, 0.78, 0.6, 0.3, 0.92], // coral
    [0.09, 0.8, 0.78, 0.07, 0.4, 0.3], // apricot
    [0.55, 0.55, 0.86, 0.13, 0.5, 0.8], // sky
    [0.97, 0.55, 0.8, 0.0, 0.0, 0.95], // rose
    [0.15, 0.6, 0.88, 0.08, 0.5, 0.6], // lemon cream
    [0.47, 0.45, 0.78, 0.55, 0.3, 0.35], // seafoam
    [0.65, 0.6, 0.8, 0.0, 0.0, 0.95], // periwinkle
    [0.11, 0.4, 0.9, 0.06, 0.3, 0.4], // cream
  ],
  whitePalettes: [
    [0.0, 0.0, 0.98, 0.0, 0.0, 0.95],
    [0.0, 0.0, 0.97, 0.0, 0.0, 0.94],
    [0.0, 0.0, 0.96, 0.0, 0.0, 0.93],
    [0.0, 0.0, 0.98, 0.0, 0.0, 0.96],
    [0.0, 0.0, 0.97, 0.0, 0.0, 0.95],
    [0.0, 0.0, 0.99, 0.0, 0.0, 0.97],
    [0.0, 0.0, 0.96, 0.0, 0.0, 0.94],
    [0.0, 0.0, 0.98, 0.0, 0.0, 0.96],
    [0.0, 0.0, 0.97, 0.0, 0.0, 0.95],
    [0.0, 0.0, 0.99, 0.0, 0.0, 0.98],
  ],
} as const satisfies ButterfliesConfig;
