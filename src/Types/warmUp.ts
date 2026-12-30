import type * as THREE from 'three';
import type ShrineHall from '../Game/World/Shrines/ShrineHall';

export type Drawable = THREE.Mesh | THREE.Points | THREE.Line | THREE.Sprite;

export type WarmUpStage = 'off' | 'plain' | 'dissolve';

export interface WarmUpTarget {
  setWarmUp(stage: WarmUpStage): void;
}

export interface CompiledProgram extends THREE.WebGLProgram {
  isReady(): boolean;
}

export interface ShaderWarmUpSetup {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene: THREE.Scene;
  readonly camera: THREE.Camera;
  readonly target: THREE.WebGLRenderTarget | null; // where the scene is drawn, so programs match its colour space and tone mapping
  readonly targets: readonly WarmUpTarget[];
  readonly onProgress: (share: number) => void;
}

export interface SliceLimits {
  readonly sliceMs: number; // work done in one frame
  readonly perFrame?: number; // items done in one frame at most, no limit when left out
  readonly isStopped: () => boolean;
}

export interface ShrineWarmUpSetup {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene: THREE.Scene;
  readonly camera: THREE.PerspectiveCamera;
  readonly hall: ShrineHall;
  readonly guests: readonly THREE.Object3D[]; // Inyo and the gear she may take out inside
  readonly isStopped: () => boolean;
  readonly onProgress: (share: number) => void;
}

export interface ShrineRehearsalSetup {
  readonly renderer: THREE.WebGLRenderer;
  readonly world: THREE.Scene;
  readonly camera: THREE.PerspectiveCamera;
  readonly createHall: (
    stage: THREE.Scene,
    isStopped: () => boolean,
  ) => Promise<ShrineHall | null>;
  readonly guests: readonly THREE.Object3D[]; // go in with her, hidden gear too, so need shaders for the light of the hall
  readonly prepare: (hall: ShrineHall) => void; // gives it the fog and mirror the real one gets
  readonly isStopped: () => boolean;
}

export interface UnseenDrawsSetup {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene: THREE.Scene;
  readonly camera: THREE.Camera;
  readonly target: () => THREE.WebGLRenderTarget | null;
}
