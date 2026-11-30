import type * as THREE from 'three';

export interface PlacementSet {
  readonly fieldCount: number;
  readonly types: readonly Float32Array[]; // rows of x, groundY, z, yaw, scale
}

export interface ScatterConfig {
  readonly activeRadius: number;
  readonly unloadMargin: number;
  readonly minMove: number;
}

export interface ScatterType {
  readonly geometry: THREE.BufferGeometry;
  readonly material: THREE.Material;
  readonly matrices: Float32Array; // 16 per instance
  readonly positions: Float32Array; // x, z per instance
}

export type ColliderType = Pick<
  ScatterType,
  'geometry' | 'matrices' | 'positions'
>;

export interface ClusterStreamingSetup {
  readonly centers: Float32Array; // x, z per cluster
  readonly cellSize: number; // m
  readonly unloadMargin: number; // m
  readonly minMove: number; // m
  readonly onLoad: (cluster: number) => void;
  readonly onUnload?: (cluster: number) => void;
}
