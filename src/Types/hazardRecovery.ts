import type * as THREE from 'three';

export interface HazardRecoveryConfig {
  readonly damage: number;
  readonly sinkTime: number;
  readonly riseTime: number;
}

export type HazardRecoveryPhase = 'idle' | 'sinking' | 'rising';

export interface HazardRecoveryHost {
  isInHazard(feet: THREE.Vector3): boolean;
}
