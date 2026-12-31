import type * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import type HeightField from '../Game/World/Terrain/HeightField';
import type { SnowLift } from './trails';

export type MaskId =
  | 'macaw'
  | 'tribal'
  | 'wolf'
  | 'owl'
  | 'swordsman'
  | 'skeleton'
  | 'eagle'
  | 'ranger'
  | 'bear';

export type MaskPlace = 'ground' | 'floor' | 'hall';

export interface MaskSpot {
  readonly place: MaskPlace; // on the land, on a house floor, or inside a shrine hall
  readonly x: number; // from the middle of the hall inside a shrine
  readonly z: number;
  readonly y: number; // of a floor, unused on the land
  readonly yaw: number;
}

export interface MaskInfo {
  readonly id: MaskId; // also the name of its mesh in the model
  readonly name: string;
  readonly text: string;
  readonly earn: string;
  readonly region: number;
  readonly glow?: number; // colour its bright marks shine in
  readonly spot: MaskSpot;
}

export interface MasksConfig {
  readonly list: readonly MaskInfo[];
  readonly art: string; // with {id}
  readonly card: { readonly kicker: string; readonly text: string };
  readonly bone: string;
  readonly scale: number; // lying down, it is smaller on her face
  readonly glowStrength: number;
  readonly press: number; // how far its rim sits in the ground
  readonly glintRadius: number;
  readonly reach: number;
  readonly standAway: number; // where the debug panel puts her
}

export interface MaskShape {
  readonly geometry: THREE.BufferGeometry;
  readonly map: THREE.Texture | null;
  readonly glow: number;
}

export type MaskShapes = ReadonlyMap<MaskId, MaskShape>;

export interface GroundMasksSetup {
  readonly scene: THREE.Scene;
  readonly heightField: HeightField;
  readonly model: GLTF;
  readonly snowLift: SnowLift;
}
