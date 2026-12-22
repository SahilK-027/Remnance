import type * as THREE from 'three';

export interface TimeRange {
  readonly min: number;
  readonly range: number;
}

export interface FearRadius {
  readonly still: number;
  readonly walk: number;
  readonly sprint: number;
}

export interface AnimalStreamingConfig {
  readonly activeRadius: number;
  readonly activeMargin: number;
  readonly animationRadius: number;
}

export interface AnimalRigSetup {
  readonly scene: THREE.Object3D;
  readonly clip: THREE.AnimationClip;
  readonly headBones: RegExp;
  readonly length: number;
}

export interface AnimalBody {
  readonly holder: THREE.Group;
  readonly meshes: readonly THREE.Mesh[];
  readonly mixer: THREE.AnimationMixer;
  readonly model: THREE.Object3D;
}

export interface TurnBendBone {
  readonly bone: RegExp;
  readonly turn: number; // rad yawed at the full turn rate, negative swings out of the turn
  readonly look: number;
}

export interface TurnBendConfig {
  readonly fullRate: number;
  readonly ease: number;
  readonly lookEase: number;
  readonly maxLook: number;
  readonly bones: readonly TurnBendBone[];
}

export interface HealthBarConfig {
  readonly width: number;
  readonly height: number;
  readonly lift: number;
  readonly color: number;
  readonly renderOrder: number;
}
