import type * as THREE from 'three';
import type HeightField from '../Game/World/Terrain/HeightField';

export type HitEffect = 'none' | 'blood' | 'bloodSparkle' | 'burst'; // burst: an elemental blast in the air, no blood

export interface BloodRange {
  readonly min: number;
  readonly max: number;
}

export interface BloodPoolTiming {
  readonly size: number; // m across when fully spread
  readonly growTime: number; // s
}

export interface BloodDripConfig {
  readonly count: number; // drops kept at once, the oldest is reused
  readonly size: { readonly min: number; readonly max: number }; // m across
  readonly spacing: { readonly min: number; readonly max: number }; // m a wounded animal runs between drops
  readonly scatter: number; // m a drop lands to the side of the track
  readonly pairChance: number; // of drops that fall with a second beside them
  readonly linger: number; // s
  readonly fade: number; // s the drop fades out over
  readonly growTime: number; // s it spreads over
  readonly lift: number; // m above the ground
}

export interface BloodConfig {
  readonly maxPools: number;
  readonly drips: BloodDripConfig;
  readonly poolSegments: number;
  readonly poolPad: number;
  readonly poolLift: number;
  readonly ground: {
    readonly growTime: number;
    readonly dryTime: number;
    readonly linger: number;
    readonly fade: number;
  };
  readonly flow: {
    readonly stretch: number;
    readonly fingers: number;
    readonly flowTime: number;
    readonly wobble: number;
  };
  readonly rabbit: BloodPoolTiming & {
    readonly linger: number;
    readonly fade: number;
  };
  readonly heron: BloodPoolTiming & {
    readonly linger: number;
    readonly fade: number;
  };
  readonly pronghorn: BloodPoolTiming & {
    readonly linger: number;
    readonly fade: number;
  };
  readonly wolf: BloodPoolTiming;
  readonly spray: {
    readonly maxParticles: number;
    readonly color: number;
    readonly drops: number;
    readonly through: number;
    readonly up: number;
    readonly spread: number;
    readonly speed: BloodRange;
    readonly gravity: number;
    readonly drag: number;
    readonly dropLife: number;
    readonly dropSize: BloodRange;
    readonly mist: number;
    readonly mistSpeed: number;
    readonly mistDrag: number;
    readonly mistSink: number;
    readonly mistLife: number;
    readonly mistSize: number;
    readonly mistGrow: number;
    readonly mistAlpha: number;
  };
  readonly wound: {
    readonly waterDepth: number;
    readonly count: number;
    readonly color: number;
    readonly speed: number;
    readonly life: number;
    readonly size: number;
  };
}

export interface BloodDrop {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  isMist: boolean;
  age: number; // s
  life: number; // s
  width: number; // m
  grow: number; // width multiplier reached at the end of life
  gravity: number; // m/s²
  drag: number; // 1/s
  alpha: number;
  red: number;
  green: number;
  blue: number;
}

export interface BloodPoolUniforms {
  readonly uGrow: THREE.IUniform<number>;
  readonly uDry: THREE.IUniform<number>;
  readonly uAlpha: THREE.IUniform<number>;
  readonly uSeed: THREE.IUniform<number>;
  readonly uFlow: THREE.IUniform<THREE.Vector3>; // xy downhill direction in quad space, z slope 0..1
  readonly uFlowProgress: THREE.IUniform<number>; // 0..1 rivulet creep
}

export interface BloodPool {
  readonly mesh: THREE.Mesh;
  readonly geometry: THREE.PlaneGeometry;
  readonly material: THREE.MeshStandardMaterial;
  readonly uniforms: BloodPoolUniforms;
  age: number; // s since spawn
  size: number; // m across
  growTime: number; // s
  linger: number; // s after release before fading
  fade: number; // s
  released: number; // s since the pool was let go
  holdWhile: (() => boolean) | null; // pool stays while this is true
}

export interface BloodPoolOptions {
  readonly x: number;
  readonly z: number;
  readonly size: number; // m across when fully spread
  readonly growTime?: number; // s
  readonly linger?: number; // s
  readonly fade?: number; // s
  readonly holdWhile?: () => boolean;
}

export interface BloodPoolSpawner {
  spawn(options: BloodPoolOptions): BloodPool;
  release(pool: BloodPool): void;
}

export interface BloodSetup {
  readonly scene: THREE.Scene;
  readonly heightField: HeightField;
  readonly snowLift: () => number; // m the ground sits under the snow layer
}
