import type * as THREE from 'three';

export interface HazardRecoveryConfig {
  readonly damage: number;
  readonly sinkTime: number;
  readonly riseTime: number;
  readonly burnTime: number;
  readonly burnSink: number;
}

export type HazardRecoveryPhase =
  | 'idle'
  | 'burning'
  | 'perishing'
  | 'sinking'
  | 'rising';

export interface HazardRecoveryHost {
  readonly isMolten: boolean; // lava, which sets Inyo alight
  isInHazard(feet: THREE.Vector3): boolean;
}
