import type * as THREE from 'three';

export interface RescueConfig {
  readonly sampleTime: number;
  readonly spotCount: number;
  readonly spotGap: number; // distance a new spot must sit from the last one kept
  readonly minJump: number; // distance a rescue moves at least, so it leaves the hole
  readonly terrainSlack: number;
  readonly sinkTime: number;
  readonly riseTime: number;
  readonly color: number;
  readonly stuckTime: number;
  readonly stuckSpeed: number;
  readonly tipRepeat: number;
}

export type RescuePhase = 'idle' | 'sinking' | 'rising';

export interface RescueSetup {
  readonly isOpen: (x: number, z: number) => boolean;
  readonly onTip: () => void;
}

export interface RescueSpot {
  readonly feet: THREE.Vector3;
  readonly yaw: number;
}
