import type * as THREE from 'three';
import type HeightField from '../Game/World/Terrain/HeightField';
import type { SnowLift } from './trails';

export type HitEffect = 'none' | 'blood' | 'bloodSparkle' | 'burst';

export interface BloodRange {
  readonly min: number;
  readonly max: number;
}

export interface BloodPoolTiming {
  readonly size: number;
  readonly growTime: number;
}

export interface BloodDripConfig {
  readonly count: number;
  readonly size: { readonly min: number; readonly max: number };
  readonly spacing: { readonly min: number; readonly max: number };
  readonly scatter: number;
  readonly pairChance: number;
  readonly linger: number;
  readonly fade: number;
  readonly growTime: number;
  readonly lift: number;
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
  readonly deer: BloodPoolTiming & {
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
  age: number;
  life: number;
  width: number;
  grow: number;
  gravity: number;
  drag: number;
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
  readonly uFlow: THREE.IUniform<THREE.Vector3>;
  readonly uFlowProgress: THREE.IUniform<number>;
}

export interface BloodPool {
  readonly mesh: THREE.Mesh;
  readonly geometry: THREE.PlaneGeometry;
  readonly material: THREE.MeshStandardMaterial;
  readonly uniforms: BloodPoolUniforms;
  age: number;
  size: number;
  growTime: number;
  linger: number;
  fade: number;
  released: number;
  holdWhile: (() => boolean) | null;
}

export interface BloodPoolOptions {
  readonly x: number;
  readonly z: number;
  readonly size: number;
  readonly growTime?: number;
  readonly linger?: number;
  readonly fade?: number;
  readonly holdWhile?: () => boolean;
}

export interface BloodPoolSpawner {
  spawn(options: BloodPoolOptions): BloodPool;
  release(pool: BloodPool): void;
}

export interface BloodSetup {
  readonly scene: THREE.Scene;
  readonly heightField: HeightField;
  readonly snowLift: SnowLift;
}
