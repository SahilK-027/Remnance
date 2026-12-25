import type { HealthBarConfig } from '../Types/animals';

export const HEALTH_BAR = {
  size: [0.34, 0.034],
  border: 0.009,
  lift: 0.42,
  gap: 0.03, // between the bar and the tip of its marker
  markSize: { hunting: 0.075, target: 0.1, locked: 0.115 },
  grow: { from: 9, most: 1.8 }, // past this distance it grows, so it stays readable
  within: 45,
  shake: 0.02,
  flashTime: 0.35,
  trail: { hold: 0.4, rate: 0.9 }, // the lost part stays, then drains, in shares of the bar
  fadeRate: 5, // 1/s
  colors: {
    fill: 0xd8281f, // the hearts' red, dark enough that tone mapping does not turn it pink
    trail: 0xdfc79a,
    track: 0x14161c,
    gold: 0xdfc383, // the gold of Kiro's hunt mark, darker for the same reason
  },
  trackOpacity: 0.7,
  most: 32, // bars at once, as many as there can be wolves
  renderOrder: 10,
} as const satisfies HealthBarConfig;

export const SMALL_HEALTH_BAR = {
  ...HEALTH_BAR,
  size: [0.22, 0.026],
  border: 0.007,
  lift: 0.24,
  gap: 0.02,
  markSize: { hunting: 0.05, target: 0.07, locked: 0.085 },
} as const satisfies HealthBarConfig; // bats and bees
