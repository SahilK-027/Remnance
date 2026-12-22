import type { FirefliesConfig } from '../Types/insects';

export const FIREFLIES = {
  activeRadius: 40,
  unloadMargin: 15,
  minMove: 0.5,
  gridCellSize: 30,
  scare: {
    radius: 3,
    rise: 1.5,
    fall: 0.5,
    height: 0.8,
    distance: 2,
  },
  scale: 0.07, // model is 1.3 units long, so a firefly is about 9 cm, storybook size so it reads in play
  flapAngle: 0.9,
  flapFrequency: 40,
  wingHinge: 0.07, // model units above the body axis
  coverAngle: 0.6,
  coverHinge: 0.14, // model units
  lantern: [0, -0.035, -0.68], // model units, centre of the glowing tail
  emissiveIntensity: 3,
  ember: 0.06,
  flash: {
    rise: 0.12,
    hold: 0.18,
    fall: 0.3,
  },
  glowColor: 0xffc43d,
  selfLight: 2.5,
  selfLightReach: 0.105,
  bodyLift: 0.45, // share of its own colour the body shows at night, so it never reads black
  shell: {
    inflate: 0.013,
    sharpness: 1.6,
    intensity: 0.5,
  },
  halo: {
    size: 0.2,
    intensity: 0.25,
    fadeNear: 25,
    fadeFar: 45,
  },
  night: {
    inAfterDusk: 0, // h
    inDuration: 1, // h
    outBeforeDawn: 1, // h
    outDuration: 1, // h
  },
  hiddenSeasons: ['winter'],
} as const satisfies FirefliesConfig;
