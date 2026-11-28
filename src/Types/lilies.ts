import type * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import type { PlacementSet } from './placement';

export interface LilyKindConfig {
  readonly surfaceOffset: number;
  readonly pushRadius: number;
  readonly maxPush: number;
}

export interface LilyPadConfig extends LilyKindConfig {
  readonly color: number;
}

export interface LiliesConfig {
  readonly activeRadius: number;
  readonly unloadMargin: number;
  readonly minMove: number;
  readonly gridCellSize: number;
  readonly pads: LilyPadConfig;
  readonly flowers: LilyKindConfig;
}

export interface LiliesSetup {
  readonly padModel: GLTF;
  readonly flowerModel: GLTF;
  readonly padPlacement: PlacementSet; // one row per pad: x, z, yaw, scale, frequency, amplitude, phase, cluster
  readonly flowerPlacement: PlacementSet; // same rows as pads, same clusters
  readonly clusters: PlacementSet; // one row per cluster: centre x, z
}

export interface LilyKindParams {
  pushRadius: number; // m
  maxPush: number; // m
}

export interface LiliesParams {
  activeRadius: number; // m
  readonly pads: LilyKindParams;
  readonly flowers: LilyKindParams;
}

export interface LilyUniforms {
  readonly [name: string]: THREE.IUniform;
  readonly uTime: THREE.IUniform<number>; // s
  readonly uPlayerPosition: THREE.IUniform<THREE.Vector3>;
  readonly uInteractRadius: THREE.IUniform<number>; // m
  readonly uMaxPush: THREE.IUniform<number>; // m
}
