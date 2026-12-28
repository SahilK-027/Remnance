import type * as THREE from 'three';
import type Player from '../Game/Entities/Player/Player';
import type WaterFoam from '../Game/World/Water/WaterFoam';

export interface PlayerSplashesConfig {
  readonly step: { readonly maxAnkle: number };
  readonly plunge: {
    readonly speed: { readonly min: number; readonly max: number };
    readonly size: { readonly min: number; readonly max: number };
  };
  readonly freestyle: {
    readonly hands: readonly string[];
    readonly feet: readonly string[];
    readonly turn: number;
  };
  readonly arm: { readonly elbow: string; readonly hand: string };
}

export interface PlayerSplashesSetup {
  readonly player: Player;
  readonly foam: WaterFoam;
}

export interface SwimLimb {
  readonly bone: THREE.Object3D;
  readonly isHand: boolean;
  furthest: number; // highest point while rising, lowest while sinking
  isRising: boolean;
}
