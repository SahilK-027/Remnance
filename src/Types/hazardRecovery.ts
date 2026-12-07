import type * as THREE from 'three';

export interface HazardRecoveryConfig {
  readonly damage: number; // hearts lost per fall in
  readonly sinkTime: number; // s Inyo burns away where she fell in
  readonly riseTime: number; // s she gathers back on the hall's entry pad
}

export type HazardRecoveryPhase = 'idle' | 'sinking' | 'rising';

export interface HazardRecoveryHost {
  isInHazard(feet: THREE.Vector3): boolean;
}
