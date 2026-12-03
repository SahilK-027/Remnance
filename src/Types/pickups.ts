import type * as THREE from 'three';

export interface PickupDissolveConfig {
  readonly duration: number;
  readonly edgeColor: string;
  readonly noiseScale: number;
  readonly ragged: number;
  readonly edgeWidth: number;
  readonly edgeGlow: number;
  readonly flashGlow: number;
}

export interface PickupGlintConfig {
  readonly every: number;
  readonly radius: number;
  readonly lift: number;
  readonly count: number;
}

export interface GlintSource {
  forEachGlint(visit: (x: number, y: number, z: number) => void): void;
}

export interface GlintEntry {
  readonly source: GlintSource;
  readonly radius: number; // m from Inyo this source sparkles within
}

export interface PickupDissolveUniforms {
  readonly uDissolveOn: THREE.IUniform<number>;
  readonly uDissolveCut: THREE.IUniform<number>;
  readonly uDissolveFlash: THREE.IUniform<number>;
  readonly uDissolveInstance: THREE.IUniform<number>;
  readonly uDissolveEdge: THREE.IUniform<THREE.Color>;
  readonly uDissolveShape: THREE.IUniform<THREE.Vector4>;
}
