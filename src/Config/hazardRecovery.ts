import type { HazardRecoveryConfig } from '../Types/hazardRecovery';

export const HAZARD_RECOVERY = {
  damage: 1,
  sinkTime: 0.55,
  riseTime: 0.7,
} as const satisfies HazardRecoveryConfig;
