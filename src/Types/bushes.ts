import type * as THREE from 'three';
import type { PlacementSet } from './placement';

export interface BushColorsConfig {
  readonly shadow: number;
  readonly mid: number;
  readonly highlight: number;
}

export interface BushesConfig {
  readonly activeRadius: number;
  readonly unloadMargin: number;
  readonly minMove: number;
  readonly gridCellSize: number;
  readonly colors: BushColorsConfig;
  readonly colorVariation: number;
  readonly variationTiling: number;
}

export interface BushesSetup {
  readonly placement: PlacementSet; // one row per bush: x, groundY, z, scale x, y, z, cluster
  readonly clusters: PlacementSet; // one row per cluster: centre x, z
  readonly leaves: PlacementSet; // one row per leaf: x, y, z, normal x, y, z, roll, size
  readonly leafMask: THREE.Texture;
  readonly variationMask: THREE.Texture;
  readonly lightDirection: THREE.Vector3;
}
