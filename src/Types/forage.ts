import type * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import type { FORAGE_KIND, FORAGE_STATE } from '../Config/forage';
import type WaterFoam from '../Game/World/Water/WaterFoam';
import type { PlacementSet } from './placement';
import type { SnowLift } from './trails';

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
  readonly float: {
    readonly draft: number;
    readonly plunge: number;
    readonly lift: number;
    readonly drag: number;
    readonly bob: number;
    readonly bobRate: number;
    readonly rock: number;
    readonly splash: {
      readonly size: readonly [number, number];
      readonly speed: readonly [number, number];
    };
    readonly ring: {
      readonly every: number;
      readonly radius: number;
      readonly speed: number;
      readonly width: number;
      readonly life: number;
    };
  };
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

export interface PalmHold {
  readonly palm: number; // row in the tree placement
  readonly rest: THREE.Vector3; // on that palm while it stands straight and still
}

export interface ForageSpot {
  readonly item: ForageItem;
  readonly food: string; // inventory food id, `mushroom_hearthcap`, `berries_red`, `pineCone`, `apple`
  readonly geometry: number; // BatchedMesh geometry id, full detail
  readonly farGeometry: number;
  x: number;
  z: number;
  readonly hangX: number; // where it grows; x, z drift to land while it falls
  readonly hangZ: number;
  readonly landX: number;
  readonly landZ: number;
  readonly growsHanging: boolean;
  readonly hold: PalmHold | null; // coconuts on a palm sway with it
  readonly groundY: number; // where a fallen apple rests
  readonly homeY: number;
  readonly yaw: number;
  readonly scale: number;
  y: number;
  fallX: number; // where it let go
  fallY: number;
  fallZ: number;
  fallSpeed: number;
  tumble: number;
  state: ForageState;
  isHanging: boolean;
  isAfloat: boolean;
  isNear: boolean;
  instance: number; // BatchedMesh instance id, -1 while not drawn
}

export interface GoldcapLand {
  readonly spots: readonly (readonly [number, number, number, number])[]; // x, y, z, yaw in growth order
  step: number; // times picked, the Goldcap stands at spots[step % length]
  readyDay: number;
}

export interface ForageSave {
  readonly goldcap: readonly {
    readonly step: number;
    readonly readyDay: number;
  }[];
}

export interface ForageEvents {
  picked: string;
  goldcapPicked: number;
  shaken: THREE.Vector3;
  landed: { readonly item: ForageItem; readonly point: THREE.Vector3 };
  splashed: THREE.Vector3;
}

export interface ForageSetup {
  readonly scene: THREE.Scene;
  readonly placement: PlacementSet;
  readonly coconutHolds: PlacementSet; // one row per coconut: palm or -1, then its rest place
  readonly carryPalm: (palm: number, point: THREE.Vector3) => THREE.Vector3;
  readonly model: GLTF;
  readonly cooldowns: Readonly<Record<string, number>>; // save key → epoch ms the spot grows back
  readonly saved: ForageSave | null;
  readonly day: () => number;
  readonly groundHeight: (x: number, z: number) => number;
  readonly snowLift: SnowLift;
  readonly snowOpacity: () => number;
  readonly foam: WaterFoam | null;
}
