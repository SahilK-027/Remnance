import type { MountainsConfig } from '../Types/mountains';

export const MOUNTAINS = {
  renderOrder: 1, // drawn after near opaque objects so hidden peak pixels fail the depth test
  noiseSize: 64, // texels per axis of the baked snow noise cube
  snow: {
    coverage: 0.36, // 0 to 1, lower is more snow and less bare rock
    sharpness: 0.64, // 0 to 1, snow edge break-up into streaks
    noiseScale: 0.016, // noise cubes per m
    detailRatio: 3.1, // detail noise frequency over the base
    colorSnow: 0xffffff,
    colorSnowShadow: 0xfffef7,
    colorRock: 0x888888,
    colorRockDark: 0x888888,
  },
  haze: {
    followAtmosphere: true, // haze colour tracks the live fog instead of `color`
    color: 0xc4dbf0,
    horizonMix: 0.4, // share of the horizon colour blended into the fog colour
    near: 40, // m, haze starts
    far: 1050, // m, haze is full
    strength: 0.42, // blend toward the haze colour
    desaturate: 0.55, // saturation lost at full haze
    flatten: 0.7, // contrast pulled toward the haze brightness
    warmColor: 0xffd9a0,
    warmth: 0.35, // 0 to 1 sun-side warm tint at a low sun
    lowSunStart: 0.12, // sun height where warmth is full
    lowSunEnd: 0.5, // sun height where warmth is gone
    bandStrength: 0.5, // how far low slopes sink into the haze
    bandLow: 30, // m, world height where the base band starts fading
    bandHigh: 120, // m, world height where the base band is gone
  },
} as const satisfies MountainsConfig;
