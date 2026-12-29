import type * as THREE from 'three';
import type { ArrowKind } from './archery';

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
  readonly length?: number; // left out when the model is made at its real size
  readonly isPivotKept?: boolean; // turns about the model's own origin, not the middle of its box
  readonly isAfloat?: boolean; // the model's own origin is the water surface, not its feet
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

export type HealthMark = 'none' | 'hunting' | 'locked';

export interface HealthBarConfig {
  readonly hasBar: boolean; // off: only the mark shows
  readonly size: readonly [number, number];
  readonly border: number;
  readonly lift: number;
  readonly gap: number;
  readonly markSize: {
    readonly hunting: number;
    readonly locked: number;
  };
  readonly grow: { readonly from: number; readonly most: number };
  readonly within: number;
  readonly shake: number;
  readonly flashTime: number;
  readonly trail: { readonly hold: number; readonly rate: number };
  readonly fadeRate: number;
  readonly colors: {
    readonly fill: number;
    readonly trail: number;
    readonly track: number;
    readonly gold: number;
  };
  readonly trackOpacity: number;
  readonly most: number;
  readonly renderOrder: number;
}

export interface SwarmLook {
  readonly id: number;
  readonly live: readonly THREE.Vector3[];
  readonly size: number; // with none of them defeated
  readonly hasNoticed: boolean;
}

export interface BodySize {
  readonly radius: number;
  readonly height: number;
}

export type ScaredWildlife =
  | 'deer'
  | 'herons'
  | 'ducks'
  | 'rabbits'
  | 'critters'
  | 'koi';

export interface ScareConfig {
  readonly time: number;
  readonly arrow: Readonly<Record<ArrowKind, number>>;
  readonly wild: Readonly<
    Record<ScaredWildlife, Readonly<Record<ArrowKind, number>>>
  >;
  readonly fire: number;
  readonly pets: {
    readonly flee: number;
    readonly safe: number;
    readonly cryGap: number;
    readonly wary: number;
    readonly runPast: number;
    readonly arrowTime: number;
  };
}

export interface FootPrint {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly heading: number;
  readonly length: number;
  readonly width: number;
  readonly speed: number;
}

export interface FootPrintsConfig {
  readonly name: string;
  readonly legs: readonly { readonly sole: readonly string[] }[];
  readonly maxLift: number;
  readonly prints: { readonly band: number; readonly size: number };
}
