import type * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import type Player from '../Game/Entities/Player/Player';
import type { PlayerClip } from './player';

export type TorchBearer = Pick<
  Player,
  | 'bone'
  | 'holdTorch'
  | 'clipName'
  | 'isBowOut'
  | 'isCollapsed'
  | 'isGliding'
  | 'isSwimming'
  | 'isInBoat'
>;

export type Quat = readonly [number, number, number, number]; // x, y, z, w

export interface TorchSeat {
  readonly bone: string;
  readonly position: readonly [number, number, number]; // m in the bone's frame
  readonly quaternion: Quat;
}

export interface HoldBone {
  readonly bone: string;
  readonly held: Quat; // in the parent bone's frame
  readonly low: Quat;
  readonly share: number; // 0 keeps the clip, 1 replaces it
  readonly steady: number; // 0 swings with the chest, 1 ignores its twist and lean
}

export interface TorchConfig {
  readonly night: { readonly from: number; readonly to: number }; // h, lights itself at dusk and goes out at dawn
  readonly grip: TorchSeat;
  readonly hold: readonly HoldBone[];
  readonly lowClips: readonly PlayerClip[]; // clips that carry the torch lower
  readonly raiseRate: number; // 1/s
  readonly stowRate: number; // 1/s, quick so the hand is free for the bow or a stroke
  readonly lowRate: number; // 1/s
  readonly growBy: number; // raise at which the torch is full size in the hand
  readonly shown: number; // raise and glow under this hide it
  readonly lightAt: number; // raise past which the flame catches
  readonly glowRate: { readonly rise: number; readonly fall: number }; // 1/s
  readonly flame: {
    readonly size: readonly [number, number]; // m, card with its halo and sparks
    readonly foot: number; // m from the cloth's middle down to the card's foot
    readonly clear: number; // m toward the camera
    readonly core: readonly [number, number, number]; // linear rgb
    readonly body: readonly [number, number, number];
    readonly rim: readonly [number, number, number];
    readonly trail: number; // s of travel the tip lags behind
    readonly maxLean: number; // m
    readonly spring: number; // 1/s², pulls the tip to where it trails
    readonly damping: number; // 1/s, low enough that a stop swings it past upright
    readonly gustSpeed: number; // m/s that whips the flame hardest
    readonly gustRate: number; // 1/s
    readonly flow: { readonly still: number; readonly moving: number }; // how fast the fire climbs
    readonly stretch: readonly (readonly [number, number, number])[]; // amplitude, rad/s, phase
    readonly stretchLight: number; // light change per share of stretch
  };
  readonly cloth: {
    readonly ember: number;
    readonly strength: number;
    readonly char: number;
  }; // glow colour, glow, tint while lit
  readonly light: {
    readonly color: number;
    readonly intensity: number;
    readonly distance: number; // m
    readonly decay: number;
    readonly lift: number; // m over the flame, so Inyo beside it is not blown out
  };
}

export interface HandTorchSetup {
  readonly scene: THREE.Scene; // holds the light and the flame, so the flame stays upright
  readonly model: GLTF;
  readonly bearer: TorchBearer;
}
