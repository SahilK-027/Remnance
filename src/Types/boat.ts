import type * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import type Input from '../Game/Core/Input';
import type Physics from '../Game/Core/Physics/Physics';
import type Player from '../Game/Entities/Player/Player';
import type BoatLever from '../Game/Systems/Boat/BoatLever';
import type HeightField from '../Game/World/Terrain/HeightField';
import type WaterFoam from '../Game/World/Water/WaterFoam';
import type Waterline from '../Game/World/Water/Waterline';
import type { BoatSave } from './save';

export type LeverNotch = -1 | 0 | 1; // back, stopped, ahead

type Turns = readonly [number, number, number]; // one for each joint from the palm out

export interface BoatLeverConfig {
  readonly stop: number;
  readonly go: number;
  readonly back: number;
  readonly stiffness: number;
  readonly damping: number;
  readonly takeTime: number;
  readonly leaveTime: number;
  readonly letGoAfter: number;
}

export interface BoatWheelsConfig {
  readonly radius: number;
  readonly slip: number;
  readonly pushSpin: number;
  readonly turnSpin: number;
  readonly rate: number;
}

export interface BoatConfig {
  readonly position: readonly [number, number];
  readonly formerSpawns: readonly string[];
  readonly startYaw: number;
  readonly scale: number;
  readonly modelYawOffset: number;
  readonly interactRadius: number;
  readonly exitSideOffset: number;
  readonly acceleration: number;
  readonly coasting: number;
  readonly maxSpeed: number;
  readonly reverseSpeedFactor: number;
  readonly turnRate: number;
  readonly turnEase: number;
  readonly minWaterDepth: number;
  readonly draft: number;
  readonly collider: {
    readonly half: readonly [number, number, number];
    readonly centreY: number;
    readonly friction: number;
  };
  readonly hull: {
    readonly outline: readonly (readonly [along: number, half: number])[];
    readonly lidHeight: number;
    readonly tuck: number;
    readonly clear: number;
    readonly widen: number;
  };
  readonly eyes: {
    readonly position: readonly [along: number, up: number, side: number];
    readonly size: readonly [number, number];
    readonly color: number;
    readonly coreColor: number;
    readonly glow: number;
    readonly spill: number;
    readonly spillReach: number;
    readonly halo: number;
    readonly haloSize: number;
    readonly renderOrder: number;
  };
  readonly floatOffset: number;
  readonly bobAmplitude: number;
  readonly bobFrequency: number;
  readonly lean: {
    readonly perSpeed: number;
    readonly most: number;
    readonly inTurn: number;
    readonly sway: number;
    readonly swayRate: number;
  };
  readonly lever: BoatLeverConfig;
  readonly wheels: BoatWheelsConfig;
}

export interface BoatRiderConfig {
  readonly seatHeight: number;
  readonly seatAhead: number;
  readonly floor: number;
  readonly feet: {
    readonly apart: number;
    readonly ahead: number;
    readonly ankle: number;
  };
  readonly grip: {
    readonly up: number;
    readonly in: number;
    readonly palm: number;
    readonly side: number;
    readonly elbow: number;
    readonly twist: number;
    readonly thumb: Turns;
    readonly curl: Turns;
  };
  readonly lap: {
    readonly along: number;
    readonly back: number;
    readonly up: number;
    readonly out: number;
    readonly inward: number;
    readonly curl: Turns;
  };
  readonly breath: {
    readonly rate: number;
    readonly chest: number;
    readonly head: number;
  };
}

type BoneTurn = readonly [x: number, y: number, z: number, w: number];

export interface BoatMapConfig {
  readonly width: number;
  readonly height: number;
  readonly wave: {
    readonly from: number;
    readonly full: number;
    readonly droop: number;
    readonly ripple: number;
  };
  readonly place: {
    readonly ahead: number;
    readonly up: number;
    readonly aside: number;
    readonly tilt: number;
    readonly turn: number;
  };
  readonly hold: { readonly x: number; readonly y: number };
  readonly fingersAlong: number;
  readonly gap: {
    readonly turn: number;
    readonly lean: number;
    readonly along: number;
    readonly edge: number;
    readonly side: number;
  };
  readonly elbow: number;
  readonly forearmShare: number;
  readonly body: {
    readonly spine: number;
    readonly neck: number;
    readonly head: { readonly down: number; readonly aside: number };
  };
  readonly fingers: readonly {
    readonly bone: string;
    readonly turn: BoneTurn;
  }[];
  readonly backTint: readonly [number, number, number];
}

export interface BoatArcherConfig {
  readonly floor: number;
  readonly ahead: number;
  readonly aimYaw: number;
  readonly aimPitch: number;
  readonly bend: number;
  readonly turnRate: number;
  readonly turnEase: number;
  readonly lookBeyond: number;
  readonly riseTime: number;
  readonly lean: number;
  readonly holdBowFrom: number;
  readonly sitWithin: number;
  readonly step: { readonly time: number; readonly lift: number };
  readonly room: { readonly ahead: number; readonly apart: number };
  readonly boot: {
    readonly toe: number;
    readonly heel: number;
    readonly half: number;
  };
  readonly boards: readonly (readonly [along: number, halfWidth: number])[];
  readonly narrowest: number;
}

export interface BoatCourse {
  x: number;
  z: number;
  yaw: number;
  speed: number;
  isDriving: boolean;
}

export interface BoatParams {
  acceleration: number;
  maxSpeed: number;
  turnRate: number;
}

export interface BoatEvents {
  boarded: undefined;
  leverMoved: undefined;
}

export interface BoatRide {
  readonly group: THREE.Object3D;
  readonly seat: THREE.Object3D;
  readonly lever: BoatLever;
  readonly speed: number;
  readonly steer: number; // -1 to 1, eased
}

export interface BoatWheel {
  readonly node: THREE.Object3D;
  readonly side: 1 | -1;
  readonly radius: number;
  readonly place: THREE.Vector3; // world position of the axle
  turn: number;
  rate: number; // ahead is positive
}

export interface BoatSetup {
  readonly scene: THREE.Scene;
  readonly physics: Physics;
  readonly input: Input;
  readonly player: Player;
  readonly heightField: HeightField;
  readonly foam: WaterFoam | null;
  readonly waterline: Waterline | null;
  readonly boat: GLTF;
  readonly save: BoatSave | null;
  readonly regionAt: (x: number, z: number) => number;
  readonly isRegionUnlocked: (region: number) => boolean;
  readonly isBorderOpen: (from: number, to: number) => boolean;
  readonly isUnderArch: (x: number, z: number) => boolean; // room to pass under the bridge
}
