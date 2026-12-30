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
  readonly covers: (x: number, z: number) => boolean; // whether that water lies there
  readonly stepScale: (feetY: number) => number; // how much larger a step splashes than in a lake
  readonly wakeFrom?: number; // m of water in which she leaves a wake on foot, left out where she never does
}

export interface SwimLimb {
  readonly bone: THREE.Object3D;
  readonly isHand: boolean;
  furthest: number; // highest point while rising, lowest while sinking
  isRising: boolean;
}
