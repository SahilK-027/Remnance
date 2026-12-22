import type { PickupDissolveConfig, PickupGlintConfig } from '../Types/pickups';

export const PICKUP_DISSOLVE = {
  duration: 0.8,
  edgeColor: '#ffd98a',
  noiseScale: 18,
  ragged: 0.06,
  edgeWidth: 0.04, // m of glowing edge above the cut
  edgeGlow: 2.2,
  flashGlow: 0.35,
} as const satisfies PickupDissolveConfig;

export const PICKUP_GLINT = {
  every: 0.7,
  radius: 45,
  lift: 0.3,
  count: 3,
} as const satisfies PickupGlintConfig;
