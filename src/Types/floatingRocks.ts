import type * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import type Physics from '../Game/Core/Physics/Physics';

export interface FloatingRockSite {
  readonly shape: number; // which of the model's rocks, 0 to 4
  readonly x: number; // m, world
  readonly y: number; // m, world height of the walkable top
  readonly z: number; // m, world
  readonly scale: number;
  readonly yaw: number; // rad
  readonly bobPeriod: number; // s for one rise and fall, each rock its own
  readonly bobPhase: number; // rad, where in its rise and fall the rock starts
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
  readonly flightReach: number; // m added round each rock that birds are pushed round
  readonly visitLift: number; // m above a rock's top a debug visit lands
}

export interface FloatingRocksSetup {
  readonly model: GLTF; // rocks named floatingRock0..4, origin at the centre of the walkable top
  readonly collider: GLTF; // convex hulls named floatingRock0Collider..4, same origin
  readonly texture: THREE.Texture;
  readonly look: FloatingRockLook;
  readonly physics: Physics;
}

export interface FloatingRocksEvents {
  visit: THREE.Vector3; // where Inyo lands, y is the surface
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

export type FloatingRockLook = Record<FloatingRockUniform, THREE.IUniform>; // the terrain's own uniforms, shared so the rocks follow its seasons and tuning
