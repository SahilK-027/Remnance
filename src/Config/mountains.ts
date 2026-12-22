import type { MountainsConfig } from '../Types/mountains';

export const MOUNTAINS = {
  renderOrder: 1, // drawn after near opaque objects so hidden peak pixels fail the depth test
  noiseSize: 64, // texels per axis of the baked snow noise cube
  snow: {
    coverage: 0.36,
    sharpness: 0.64, // 0 to 1, snow edge break-up into streaks
    noiseScale: 0.016,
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
    near: 40,
    far: 1050,
    strength: 0.42,
    desaturate: 0.55,
    flatten: 0.7,
    warmColor: 0xffd9a0,
    warmth: 0.35, // 0 to 1 sun-side warm tint at a low sun
    lowSunStart: 0.12,
    lowSunEnd: 0.5,
    bandStrength: 0.5,
    bandLow: 30,
    bandHigh: 120,
  },
} as const satisfies MountainsConfig;
