import type * as THREE from 'three';
import type { TimeRange } from './animals';

export type WarpPhase = 'glow' | 'out' | 'trail' | 'in' | 'fade';

export interface WarpConfig {
  readonly glow: number;
  readonly out: number;
  readonly trail: number;
  readonly in: number;
  readonly fade: number;
  readonly sparks: number;
  readonly sparkSize: { readonly from: number; readonly to: number };
  readonly sparkLife: TimeRange;
  readonly rates: {
    readonly out: number;
    readonly trail: number;
    readonly in: number;
  };
}

export interface WarpUniforms {
  readonly uCutOn: THREE.IUniform<number>;
  readonly uCutY: THREE.IUniform<number>;
  readonly uCutDirection: THREE.IUniform<number>;
  readonly uFlash: THREE.IUniform<number>;
}

export interface WarpLook {
  readonly uniforms: WarpUniforms;
  readonly height: number;
  readonly length: number;
  setShadows(on: boolean): void;
}

export interface WarpPlace {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export interface ModelWarpSetup {
  readonly scene: THREE.Scene;
  readonly camera: THREE.PerspectiveCamera;
  readonly group: THREE.Object3D;
  readonly model: THREE.Object3D;
  readonly length: number;
  readonly pixelHeight: () => number;
}
