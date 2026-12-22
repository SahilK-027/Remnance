import type * as THREE from 'three';
import type BushLeafMaterial from '../Game/World/Bushes/BushLeafMaterial';
import type { PackedLeaves } from './bushes';
import type { PlacementSet } from './placement';
import type { Season } from './seasons';

export type CrownColor = readonly [number, number, number]; // linear rgb, above 1 is allowed

export interface CrownRamp {
  readonly shadow: CrownColor;
  readonly mid: CrownColor;
  readonly highlight: CrownColor;
}

export type CrownPalette = Readonly<Record<Season, CrownRamp>>;

export interface TreeCrownsConfig {
  readonly leavesPerCrown: number;
  readonly windMult: number;
  readonly levelShare: readonly [number, number, number];
  readonly repackGap: number;
  readonly shadowRadius: number;
  readonly shadowStep: number;
  readonly swayReach: number;
  readonly viewSlack: number;
  readonly dropAfter: number;
  readonly shake: {
    readonly radius: number;
    readonly amount: number;
    readonly rate: number;
    readonly decay: number;
    readonly life: number;
    readonly repeatGap: number;
    readonly repeatReach: number;
  };
  readonly palettes: readonly (readonly CrownPalette[] | null)[];
}

export interface TreeCrownsSetup {
  readonly crowns: PlacementSet; // one row per crown: x, y, z, scale, type, variant, cluster
  readonly leaves: PackedLeaves; // 12 per crown, in crown order
  readonly clusterCount: number;
  readonly leafMaterial: BushLeafMaterial;
}

export interface CrownLeafUniforms {
  readonly [name: string]: THREE.IUniform;
  readonly uLeaves: THREE.IUniform<THREE.Texture>;
  readonly uCrownWind: THREE.IUniform<number>;
  readonly uCrownShake: THREE.IUniform<THREE.Vector4>; // hit x, z, age (s), on
  readonly uCrownShakeShape: THREE.IUniform<THREE.Vector4>; // radius, amount, rate, decay
  readonly uCrownShadow: THREE.IUniform<THREE.Color[]>;
  readonly uCrownMid: THREE.IUniform<THREE.Color[]>;
  readonly uCrownHighlight: THREE.IUniform<THREE.Color[]>;
}

export interface CrownLeafMaterials {
  readonly material: THREE.ShaderMaterial;
  readonly depthMaterial: THREE.MeshDepthMaterial;
}
