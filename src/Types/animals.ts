import type * as THREE from 'three';

export interface TimeRange {
  readonly min: number; // s
  readonly range: number; // s added at most
}

export interface FearRadius {
  readonly still: number; // m when Inyo stands still
  readonly walk: number; // m at walking speed
  readonly sprint: number; // m at twice walking speed and above
}

export interface AnimalStreamingConfig {
  readonly activeRadius: number; // m from Inyo inside which animals show and act
  readonly activeMargin: number; // m past the active radius before they hide again
  readonly animationRadius: number; // m inside which mixers tick every frame
}

export interface AnimalRigSetup {
  readonly scene: THREE.Object3D;
  readonly clip: THREE.AnimationClip; // pose the model is measured in
  readonly headBones: RegExp; // bones whose mean marks the head
  readonly length: number; // m along the longest horizontal side after scaling
}

export interface AnimalBody {
  readonly holder: THREE.Group;
  readonly meshes: readonly THREE.Mesh[];
  readonly mixer: THREE.AnimationMixer;
  readonly model: THREE.Object3D;
}
