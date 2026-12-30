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
  | 'isSwordOut'
  | 'isCollapsed'
  | 'isGliding'
  | 'isSwimming'
  | 'isInBoat'
>;

export type Quat = readonly [number, number, number, number]; // x, y, z, w

export interface TorchSeat {
  readonly bone: string;
  readonly position: readonly [number, number, number]; // in the bone's frame
  readonly quaternion: Quat;
}

export interface HoldBone {
  readonly bone: string;
  readonly held: Quat; // in the parent bone's frame
  readonly low: Quat;
  readonly share: number; // 0 keeps the clip, 1 replaces it
  readonly steady: number; // 0 swings with the chest, 1 ignores its twist and lean
}

export interface FlameShape {
  readonly size: readonly [number, number];
  readonly foot: number;
  readonly clear: number;
}

export type FlameMesh = THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;

export interface TorchConfig {
  readonly night: { readonly from: number; readonly to: number };
  readonly grip: TorchSeat;
  readonly hold: readonly HoldBone[];
  readonly lowClips: readonly PlayerClip[];
  readonly raiseRate: number;
  readonly stowRate: number; // 1/s, quick so the hand is free for the bow or a stroke
  readonly lowRate: number;
  readonly growBy: number;
  readonly shown: number;
  readonly lightAt: number;
  readonly glowRate: { readonly rise: number; readonly fall: number };
  readonly flame: FlameShape & {
    readonly order: number; // drawn after the rest of the see-through things
    readonly core: readonly [number, number, number];
    readonly body: readonly [number, number, number];
    readonly rim: readonly [number, number, number];
    readonly trail: number; // sideways only, so a bobbing hand never pumps the flame
    readonly maxLean: number;
    readonly spring: number; // 1/s², pulls the tip to where it trails
    readonly damping: number;
    readonly gustSpeed: number; // speed that whips the flame hardest
    readonly gustRate: number;
    readonly flow: { readonly still: number; readonly moving: number };
    readonly flicker: readonly (readonly [number, number, number])[]; // share of the light, rate, phase per wave
  };
  readonly rain: {
    readonly torch: readonly [number, number]; // flame width, height
    readonly torchLift: number; // so the small flame burns from the top of the cloth
    readonly cloth: number;
    readonly campFire: readonly [number, number];
    readonly light: number;
    readonly sound: number;
  }; // shares left in full rain, snowfall takes a little less
  readonly cloth: {
    readonly ember: number;
    readonly strength: number;
    readonly char: number;
  }; // glow colour, glow, tint while lit
  readonly light: {
    readonly color: number;
    readonly intensity: number;
    readonly distance: number;
    readonly decay: number;
    readonly lift: number;
  };
}

export interface HandTorchSetup {
  readonly scene: THREE.Scene; // holds the light and the flame, so the flame stays upright
  readonly model: GLTF;
  readonly bearer: TorchBearer;
}
