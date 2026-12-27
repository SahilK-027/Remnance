import type * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import type EventEmitter from '../Game/Core/EventEmitter';
import type HeightField from '../Game/World/Terrain/HeightField';
import type { TimeRange } from './animals';
import type { BirdClip } from './pets';

export type EagleState = 'soaring' | 'gliding' | 'flapping' | 'swooping';

export type EagleAct = 'call' | 'beat';

export type EagleId = 'vayu' | 'sora' | 'kage';

export interface EagleHome {
  readonly x: number;
  readonly y: number; // ground at its shrine
  readonly z: number;
}

export interface EagleBirdConfig {
  readonly id: EagleId;
  readonly region: number;
}

export interface EagleCourse {
  heading: number;
  speed: number;
  climb: number;
}

export interface EagleMotion {
  readonly speed: number;
  readonly climb: number;
}

export interface EagleFlightConfig {
  readonly gravity: number;
  readonly turnGain: number;
  readonly maxBank: number;
  readonly bankEase: number;
  readonly speedEase: number;
  readonly climbEase: { readonly air: number; readonly ground: number };
  readonly pitchShare: number;
  readonly pitchEase: number;
  readonly clearance: number;
  readonly lookAhead: number;
  readonly wobble: {
    readonly bank: number;
    readonly rate: number;
  };
}

export interface EagleBehaviourConfig {
  readonly motions: Record<EagleState, EagleMotion>;
  readonly beatClimb: number;
  readonly circle: TimeRange;
  readonly low: number;
  readonly middle: number;
  readonly top: TimeRange;
  readonly soarTime: TimeRange;
  readonly swoop: {
    readonly chance: number;
    readonly height: number;
    readonly pass: number;
    readonly reached: number;
    readonly time: number;
  };
  readonly call: TimeRange;
  readonly beat: TimeRange;
  readonly beatTime: number;
}

export interface EagleTurnClips {
  readonly left: BirdClip;
  readonly right: BirdClip;
  readonly from: number;
  readonly until: number;
}

export interface EaglesEvents {
  called: THREE.Vector3; // where the bird is
}

export interface EagleSetup {
  readonly id: EagleId;
  readonly body: THREE.Object3D;
  readonly clips: readonly THREE.AnimationClip[];
  readonly texture: THREE.Texture | null;
  readonly heightField: HeightField;
  readonly home: EagleHome;
  readonly events: EventEmitter<EaglesEvents>;
}

export interface EaglesSetup {
  readonly scene: THREE.Scene;
  readonly model: GLTF;
  readonly textures: Readonly<Record<EagleId, THREE.Texture | null>>;
  readonly heightField: HeightField;
  readonly shrines: Float32Array; // x, z per shrine, in region order
}
