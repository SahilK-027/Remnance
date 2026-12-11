import type * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import type { FORAGE_KIND, FORAGE_STATE } from '../Config/forage';
import type { PlacementSet } from './placement';

export type ForageKind = (typeof FORAGE_KIND)[keyof typeof FORAGE_KIND];
export type ForageState = (typeof FORAGE_STATE)[keyof typeof FORAGE_STATE];
export type ForageItem =
  | 'mushroom'
  | 'pineCone'
  | 'berries'
  | 'apple'
  | 'coconut';

export interface ForageConfig {
  readonly species: readonly string[];
  readonly berries: readonly string[];
  readonly scale: Readonly<Record<ForageItem | 'goldcap', number>>;
  readonly lift: Readonly<Record<ForageItem, number>>;
  readonly respawn: Readonly<Record<ForageItem, number>>;
  readonly activeRadius: number;
  readonly detailNear: number;
  readonly detailFar: number;
  readonly hideMargin: number;
  readonly cellSize: number;
  readonly scanEvery: number;
  readonly showBudget: number;
  readonly capacity: number;
  readonly glintRadius: number;
  readonly reach: number;
  readonly reachHeight: number;
  readonly hitRadius: Readonly<Record<'apple' | 'coconut', number>>;
  readonly coconutLieTilt: number;
  readonly gravity: number;
  readonly fallSpin: number;
  readonly castShadow: boolean;
  readonly goldcap: {
    readonly respawnDays: number;
    readonly pulse: number;
    readonly pulseRate: number;
    readonly glow: number;
    readonly glowColor: string;
    readonly metalness: number;
    readonly moteCount: number;
    readonly moteColor: string;
    readonly haloSize: number;
    readonly haloLift: number;
    readonly haloSegments: number;
  };
}

export interface ForageSpot {
  readonly item: ForageItem;
  readonly food: string; // inventory food id, `mushroom_hearthcap`, `berries_red`, `pineCone`, `apple`
  readonly geometry: number; // BatchedMesh geometry id, full detail
  readonly farGeometry: number; // light model drawn past detailNear
  x: number;
  z: number;
  readonly hangX: number; // where it grows; x, z drift to land while it falls
  readonly hangZ: number;
  readonly landX: number;
  readonly landZ: number;
  readonly growsHanging: boolean;
  readonly groundY: number; // m, where a fallen apple rests
  readonly homeY: number; // m, where it grows (hanging height for apples)
  readonly yaw: number; // rad
  readonly scale: number;
  y: number;
  fallSpeed: number; // m/s, downward
  tumble: number; // rad, apple spin while falling
  state: ForageState;
  isHanging: boolean;
  isNear: boolean; // drawn with the full-detail model
  instance: number; // BatchedMesh instance id, -1 while not drawn
}

export interface GoldcapLand {
  readonly spots: readonly (readonly [number, number, number, number])[]; // x, y, z, yaw in growth order
  step: number; // times picked, the Goldcap stands at spots[step % length]
  readyDay: number; // game day it grows back
}

export interface ForageSave {
  readonly goldcap: readonly {
    readonly step: number;
    readonly readyDay: number;
  }[]; // per land
}

export interface ForageEvents {
  picked: string; // inventory food id
  goldcapPicked: number; // land
  shaken: THREE.Vector3; // where an arrow knocked a hanging fruit loose
}

export interface ForageSetup {
  readonly scene: THREE.Scene;
  readonly placement: PlacementSet;
  readonly model: GLTF;
  readonly cooldowns: Readonly<Record<string, number>>; // save key → epoch ms the spot grows back
  readonly saved: ForageSave | null;
  readonly day: () => number; // game days elapsed
  readonly groundHeight: (x: number, z: number) => number;
  readonly snowLift: () => number; // m the ground sits under the snow layer
}
