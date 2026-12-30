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
  readonly radius: number;
}

export interface PickupDissolveUniforms {
  readonly uDissolveOn: THREE.IUniform<number>;
  readonly uDissolveCut: THREE.IUniform<number>;
  readonly uDissolveFlash: THREE.IUniform<number>;
  readonly uDissolveInstance: THREE.IUniform<number>;
  readonly uDissolveEdge: THREE.IUniform<THREE.Color>;
  readonly uDissolveShape: THREE.IUniform<THREE.Vector4>;
}

export interface ItemTagConfig {
  readonly within: number;
  readonly heightGap: number;
  readonly lift: number;
  readonly height: number;
  readonly fadeRate: number;
  readonly pixels: readonly [width: number, height: number]; // of the drawing
  readonly font: string;
  readonly padding: number; // px, beside the text
  readonly pointer: number; // px
  readonly radius: number; // px, of the corners
  readonly colors: {
    readonly plate: string;
    readonly known: string;
    readonly unknown: string;
  };
  readonly renderOrder: number;
  readonly unknown: string;
  readonly stick: string;
  readonly bone: string;
}

export interface ItemSpot {
  readonly kind: 'food' | 'stick' | 'bone' | 'mask';
  readonly id: string; // inventory food id, mask id, or the stick's or bone's place on the ground
  readonly x: number;
  readonly y: number;
  readonly z: number;
}
