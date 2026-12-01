import type * as THREE from 'three';

export interface TerrainPatchConfig {
  readonly size: number;
  readonly resolution: number;
  readonly rebuildDistance: number;
  readonly heightPadding: number;
  readonly lookAhead: number;
  readonly friction: number;
}

export interface ColliderViewConfig {
  readonly color: number;
  readonly opacity: number;
}

export interface ColliderStreamingConfig {
  readonly radius: number;
  readonly unloadMargin: number;
}

export interface CollisionGroupsConfig {
  readonly trees: number;
  readonly skipTrees: number;
}

export interface PhysicsConfig {
  readonly gravity: number;
  readonly groups: CollisionGroupsConfig;
  readonly colliderView: ColliderViewConfig;
  readonly colliderStreaming: ColliderStreamingConfig;
  readonly terrainPatch: TerrainPatchConfig;
}

export interface RayHit {
  hit: boolean;
  distance: number;
  readonly point: THREE.Vector3;
  readonly normal: THREE.Vector3;
  colliderHandle: number | null;
}
