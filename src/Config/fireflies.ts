import type { FirefliesConfig } from '../Types/insects';

export const FIREFLIES = {
  activeRadius: 40, // m, flower clusters nearer than this have their fireflies drawn
  unloadMargin: 15, // m, unloads past sqrt(activeRadius² + unloadMargin²)
  minMove: 0.5, // m Inyo moves before the next streaming pass
  gridCellSize: 30, // m
  scare: {
    radius: 3, // m from a firefly's drift centre
    rise: 1.5, // fear per s toward 1
    fall: 0.5, // fear per s toward 0
    height: 0.8, // m climbed at full fear
    distance: 2, // m drifted away from Inyo at full fear
  },
  scale: 0.07, // model is 1.3 units long, so a firefly is about 9 cm, storybook size so it reads in play
  flapAngle: 0.9, // rad, hind wing swing each side
  flapFrequency: 40, // rad/s
  wingHinge: 0.07, // model units above the body axis
  coverAngle: 0.6, // rad the wing covers stand open in flight
  coverHinge: 0.14, // model units
  lantern: [0, -0.035, -0.68], // model units, centre of the glowing tail
  emissiveIntensity: 3,
  ember: 0.06, // share of full glow between flashes
  flash: {
    rise: 0.12, // s
    hold: 0.18, // s
    fall: 0.3, // s
  },
  glowColor: 0xffc43d, // mango yellow
  selfLight: 2.5, // how strongly the lantern lights its own body
  selfLightReach: 0.105, // m from the lantern centre the light fades out over
  bodyLift: 0.45, // share of its own colour the body shows at night, so it never reads black
  shell: {
    inflate: 0.013, // m the glow shell stands off the lantern
    sharpness: 1.6, // falloff from the lantern's middle to the shell's rim
    intensity: 0.5,
  },
  halo: {
    size: 0.2, // m, quad side
    intensity: 0.25,
    fadeNear: 25, // m from the camera the halo starts to fade
    fadeFar: 45, // m it is gone
  },
  night: {
    inAfterDusk: 0, // h
    inDuration: 1, // h
    outBeforeDawn: 1, // h
    outDuration: 1, // h
  },
  hiddenSeasons: ['winter'],
} as const satisfies FirefliesConfig;
