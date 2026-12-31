import type { KeyCrystalsConfig } from '../Types/keyCrystals';

export const KEY_CRYSTALS = {
  size: 1.12, // times the cuts below, which are drawn about 1 m tall
  phaseStep: 2.1, // keeps neighbours from moving together
  spin: 0.45,
  // One per key, in the order of the keys. Rings run down as [radius, height].
  cuts: [
    {
      sides: 6,
      top: 0.46,
      rings: [
        [0.11, 0.36],
        [0.215, 0.13],
      ],
      tip: -0.46,
      belt: 0.13,
    },
    { sides: 5, top: 0.56, rings: [[0.165, 0.1]], tip: -0.52, belt: 0.1 },
    {
      sides: 4,
      top: 0.5,
      rings: [
        [0.165, 0.27],
        [0.19, -0.12],
      ],
      tip: -0.5,
      belt: 0.22,
    },
    {
      sides: 6,
      top: 0.54,
      rings: [
        [0.1, 0.32],
        [0.19, 0.2],
        [0.13, -0.16],
      ],
      tip: -0.52,
      belt: 0.2,
    },
    {
      sides: 4,
      slant: 0.62,
      rings: [
        [0.245, 0.24],
        [0.2, -0.02],
      ],
      tip: -0.46,
      belt: 0.3,
    },
    {
      sides: 5,
      slant: -0.55,
      rings: [
        [0.17, 0.32],
        [0.26, 0.08],
      ],
      tip: -0.44,
      belt: 0.08,
    },
    {
      sides: 3,
      slant: 0.75,
      rings: [
        [0.25, 0.22],
        [0.2, -0.08],
      ],
      tip: -0.48,
      belt: 0.26,
    },
    {
      sides: 7,
      top: 0.34,
      rings: [
        [0.17, 0.27],
        [0.27, 0.08],
      ],
      tip: -0.42,
      belt: 0.08,
    },
    { sides: 5, top: 0.46, rings: [[0.225, 0.14]], tip: -0.46, belt: 0.14 },
    {
      sides: 7,
      top: 0.4,
      rings: [
        [0.13, 0.33],
        [0.215, 0.17],
        [0.18, -0.1],
      ],
      tip: -0.46,
      belt: 0.17,
    },
    {
      sides: 5,
      top: 0.44,
      rings: [
        [0.16, 0.24],
        [0.235, -0.02],
      ],
      tip: -0.44,
      belt: -0.02,
    },
    {
      sides: 6,
      top: 0.5,
      rings: [
        [0.09, 0.4],
        [0.2, 0.2],
        [0.21, -0.02],
      ],
      tip: -0.48,
      belt: 0.2,
    },
  ],
  // One per region, linear rgb.
  palettes: [
    {
      deep: [0.006, 0.02, 0.3],
      body: [0.008, 0.15, 0.72],
      tip: [0.03, 0.62, 0.7],
      pale: [0.42, 0.74, 0.8],
      glow: [0.03, 0.46, 1.5],
      shade: [0.12, 0.03, 0.55],
    },
    {
      deep: [0.2, 0.002, 0.05],
      body: [0.66, 0.012, 0.05],
      tip: [0.82, 0.2, 0.03],
      pale: [0.82, 0.45, 0.4],
      glow: [1.25, 0.035, 0.06],
      shade: [0.34, 0.004, 0.2],
    },
    {
      deep: [0.002, 0.09, 0.075],
      body: [0.008, 0.3, 0.09],
      tip: [0.36, 0.66, 0.035],
      pale: [0.5, 0.76, 0.26],
      glow: [0.08, 0.72, 0.1],
      shade: [0.002, 0.16, 0.2],
    },
  ],
  ribbon: { rise: 0.02, opacity: 0.85 },
  ribbons: [
    {
      turns: 0.95,
      from: -0.3,
      to: 0.1,
      start: 0.4,
      width: 0.026,
      radius: 0.37,
      spin: 0.3,
    },
    {
      turns: 0.8,
      from: 0.26,
      to: -0.04,
      start: 3.6,
      width: 0.022,
      radius: 0.33,
      spin: 0.22,
    },
  ],
  specks: {
    count: 7,
    radius: [0.33, 0.45],
    height: [-0.36, 0.42],
    size: [0.012, 0.02],
    spin: 0.12,
    rise: 0.05,
    rate: [1.8, 3],
    reach: 5.5, // of the speck's size, length of its star rays
    waist: 0.09, // of a ray, how deep the star is cut between two rays
  },
  burst: { count: 18, size: [0.035, 0.08], waist: 0.12 }, // stars let out as a crystal melts
  halo: { reach: 0.5, strength: 0.16 },
  farGlow: { size: 4.4, opacity: 0.14 },
} as const satisfies KeyCrystalsConfig;
