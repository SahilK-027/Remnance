import type * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import type Physics from '../Game/Core/Physics/Physics';

export interface FloatingRockSite {
  readonly shape: number; // which of the model's rocks, 0 to 4
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly scale: number;
  readonly yaw: number;
  readonly bobPeriod: number;
  readonly bobPhase: number;
}

export interface FloatingRocksConfig {
  readonly sites: readonly FloatingRockSite[];
  readonly friction: number;
  readonly bobHeight: number;
  readonly bobSway: number;
  readonly stone: {
    readonly lightMid: number;
    readonly lightGain: number;
  };
  readonly moss: {
    readonly greenFrom: number;
    readonly greenTo: number;
    readonly shadeFrom: number;
    readonly shadeTo: number;
  };
  readonly flightReach: number;
  readonly visitLift: number;
}

export interface FloatingRocksSetup {
  readonly model: GLTF; // rocks named floatingRock0..4, origin at the centre of the walkable top
  readonly collider: GLTF; // convex hulls named floatingRock0Collider..4, same origin
  readonly texture: THREE.Texture;
  readonly look: FloatingRockLook;
  readonly physics: Physics;
}

export interface FloatingRocksEvents {
  visit: THREE.Vector3;
}

export type FloatingRockUniform =
  | 'uPaintColor1'
  | 'uPaintColor2'
  | 'uRockColor1'
  | 'uRockColor2'
  | 'uCliffColorMap'
  | 'uCliffAoMap'
  | 'uCliffTiling'
  | 'uCliffColorStrength'
  | 'uCliffAoStrength';

export type FloatingRockLook = Record<FloatingRockUniform, THREE.IUniform>;
