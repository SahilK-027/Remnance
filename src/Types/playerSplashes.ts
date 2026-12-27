import type * as THREE from 'three';
import type Player from '../Game/Entities/Player/Player';
import type WaterSpray from '../Game/World/Water/WaterSpray';

export interface PlayerSplashesConfig {
  readonly step: { readonly maxAnkle: number; readonly strength: number };
  readonly plunge: {
    readonly speed: { readonly min: number; readonly max: number };
    readonly strength: { readonly min: number; readonly max: number };
  };
  readonly freestyle: {
    readonly hands: readonly string[];
    readonly feet: readonly string[];
    readonly handStrength: number;
    readonly footStrength: number;
    readonly turn: number;
  };
  readonly carry: number;
}

export interface PlayerSplashesSetup {
  readonly player: Player;
  readonly spray: WaterSpray;
}

export interface SwimLimb {
  readonly bone: THREE.Object3D;
  readonly strength: number;
  furthest: number; // highest point while rising, lowest while sinking
  isRising: boolean;
}
