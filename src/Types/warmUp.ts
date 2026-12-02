import type * as THREE from 'three';

export type WarmUpStage = 'off' | 'plain' | 'dissolve';

export interface WarmUpTarget {
  setWarmUp(stage: WarmUpStage): void; // shows sample bodies, with their dissolve materials on 'dissolve'
}

export interface ShaderWarmUpSetup {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene: THREE.Scene;
  readonly camera: THREE.Camera;
  readonly target: THREE.WebGLRenderTarget | null; // where the scene is drawn, so programs match its colour space and tone mapping
  readonly targets: readonly WarmUpTarget[];
}
