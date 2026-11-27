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
