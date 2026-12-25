import type { HazardRecoveryConfig } from '../Types/hazardRecovery';

export const HAZARD_RECOVERY = {
  damage: 1,
  sinkTime: 0.55,
  riseTime: 0.7,
  burnTime: 2, // Inyo's death clip lands at 1.9
  burnSink: 0.35, // how far Inyo goes down into the lava while burning
} as const satisfies HazardRecoveryConfig;
