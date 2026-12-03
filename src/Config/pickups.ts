import type { PickupDissolveConfig, PickupGlintConfig } from '../Types/pickups';

export const PICKUP_DISSOLVE = {
  duration: 0.8, // s
  edgeColor: '#ffd98a',
  noiseScale: 18, // 1/m, ragged cut detail
  ragged: 0.06, // m the cut line wanders
  edgeWidth: 0.04, // m of glowing edge above the cut
  edgeGlow: 2.2,
  flashGlow: 0.35, // whole body glow at the middle of the dissolve
} as const satisfies PickupDissolveConfig;

export const PICKUP_GLINT = {
  every: 0.7, // s between sparkles over each pickup
  radius: 45, // m from Inyo animal drops sparkle within (forage uses FORAGE.glintRadius)
  lift: 0.3, // m above the pickup
  count: 3, // sparkles per glint
} as const satisfies PickupGlintConfig;
