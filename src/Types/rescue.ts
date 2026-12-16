import type * as THREE from 'three';

export interface RescueConfig {
  readonly sampleTime: number; // s between safe-spot samples
  readonly spotCount: number; // safe spots kept, newest last
  readonly spotGap: number; // m a new spot must sit from the last one kept
  readonly minJump: number; // m a rescue moves at least, so it leaves the hole
  readonly terrainSlack: number; // m feet may sit above the terrain and still count as on it
  readonly sinkTime: number; // s Inyo fades out where she is stuck
  readonly riseTime: number; // s she gathers back on the safe spot
  readonly color: number; // dissolve glow
  readonly stuckTime: number; // s pushing without moving before the stuck tip shows
  readonly stuckSpeed: number; // m/s, slower than this while pushing counts as stuck
  readonly tipRepeat: number; // s before the stuck tip may show again
}

export type RescuePhase = 'idle' | 'sinking' | 'rising';

export interface RescueSetup {
  readonly isOpen: (x: number, z: number) => boolean; // ground in an unlocked region
  readonly onTip: () => void; // the player looks stuck
}

export interface RescueSpot {
  readonly feet: THREE.Vector3;
  readonly yaw: number;
}
