import type * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import type Player from '../Game/Entities/Player/Player';
import type HeightField from '../Game/World/Terrain/HeightField';

export interface TrialRingSpot {
  readonly x: number;
  readonly y: number; // m world height of the hole's centre
  readonly z: number;
  readonly yaw: number; // rad, the way she flies through
}

export interface RingTrialConfig {
  readonly launch: {
    readonly x: number;
    readonly z: number;
    readonly yaw: number;
  };
  readonly rings: readonly TrialRingSpot[];
  readonly lift: number;
  readonly updraft: {
    readonly streaks: number;
    readonly width: number;
    readonly length: readonly [number, number];
    readonly speed: readonly [number, number];
    readonly spread: number;
    readonly height: number;
    readonly opacity: number;
    readonly color: number;
  };
  readonly holeRadius: number;
  readonly catchMargin: number;
  readonly bodyLift: number;
  readonly bob: { readonly height: number; readonly period: number };
  readonly take: {
    readonly time: number;
    readonly spin: number;
    readonly swell: number;
    readonly glow: number;
  };
  readonly returnTime: number;
  readonly glowColor: number;
  readonly cullDistance: number;
  readonly greet: { readonly near: number; readonly rearm: number };
  readonly areaMargin: number;
  readonly chest: string;
  readonly outfitReason: string;
  readonly callLessonDelay: number;
  readonly goal: { readonly radius: number; readonly below: number };
}

export interface RingTrialSetup {
  readonly scene: THREE.Scene;
  readonly player: Player;
  readonly heightField: HeightField;
  readonly model: GLTF;
  readonly goal: THREE.Vector3; // highest point of the spire she must land on
}

export interface RingTrialCount {
  readonly taken: number;
  readonly total: number;
}

export interface RingTrialReset extends RingTrialCount {
  readonly isOnGoal: boolean; // she reached the spire, just without every ring
}

export interface RingTrialEvents {
  approached: null; // she walked up to the start
  taken: RingTrialCount;
  completed: null; // every ring in one flight, then a landing on the spire
  reset: RingTrialReset; // she came down short of a win
  visit: { readonly spot: THREE.Vector3; readonly yaw: number };
}
