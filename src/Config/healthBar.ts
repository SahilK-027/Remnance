import type { HealthBarConfig } from '../Types/animals';

export const HEALTH_BAR = {
  width: 0.45,
  height: 0.055,
  lift: 0.45,
  color: 0xf0663a,
  renderOrder: 10,
} as const satisfies HealthBarConfig;
