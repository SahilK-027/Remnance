import type * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import type Physics from '../Game/Core/Physics/Physics';
import type Player from '../Game/Entities/Player/Player';
import type { PlacementSet } from './placement';

export interface SpringPadsConfig {
  readonly launchHeight: number;
  readonly launchForward: number;
  readonly cooldown: number;
  readonly scale: number;
  readonly entryHeight: number;
  readonly tilt: number;
  readonly padTurn: number;
  readonly plankThickness: number;
  readonly slabPadding: number;
  readonly halfWidth: number;
  readonly halfDepth: number;
  readonly coilFoot: number;
  readonly squashTime: number;
  readonly sinkDepth: number;
  readonly releaseTime: number;
  readonly cullDistance: number;
  readonly animateDistance: number;
  readonly standDistance: number;
  readonly standBelow: number;
  readonly standAbove: number;
  readonly friction: number;
  readonly stoneRestitution: number;
  readonly stoneColor: readonly [number, number, number];
  readonly fx: SpringPadsFxConfig;
}

export interface SpringPadsFxConfig {
  readonly duration: number;
  readonly leafCount: number;
  readonly leafGravity: number;
  readonly ringColor: number;
  readonly dustColor: number;
  readonly leafColor: number;
}

export interface SpringPadsParams {
  launchHeight: number;
  launchForward: number;
  cooldown: number;
}

export interface SpringPadsSetup {
  readonly scene: THREE.Scene;
  readonly physics: Physics;
  readonly player: Player;
  readonly placement: PlacementSet;
  readonly stones: PlacementSet;
  readonly rockModels: readonly GLTF[];
  readonly rockTexture: THREE.Texture;
  readonly plate: GLTF;
  readonly coil: GLTF;
}

export interface SpringPad {
  readonly index: number;
  readonly group: THREE.Group; // ground position and yaw
  readonly plate: THREE.Group; // moves with the squash
  readonly coil: THREE.Object3D; // coil instance transform
  readonly slabCentre: THREE.Vector3; // world
  readonly slabInverse: THREE.Quaternion; // world to slab frame
  readonly launchDirection: THREE.Vector3; // flat, toward the open edge
  readonly slabOffset: THREE.Vector3; // slab centre in the pad group
  readonly slabLocal: THREE.Quaternion; // slab rotation in the pad group
  readonly yaw: number;
  glow: number; // glyph opacity
  time: number; // s since the launch, negative when idle
  cooldown: number; // s
}

export interface SpringPadsEvents {
  launched: THREE.Vector3; // the pad's centre
}
