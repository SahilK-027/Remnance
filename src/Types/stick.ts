import type * as THREE from 'three';
import type HeightField from '../Game/World/Terrain/HeightField';
import type { RewardCard } from './chests';
import type { SwordWield } from './sword';

export type StickModelId =
  | 'stickModel'
  | 'stickBandedModel'
  | 'stickClubModel'
  | 'stickBigClubModel';

export interface StickLevel {
  readonly need: number; // sticks found
  readonly model: StickModelId;
  readonly wield: SwordWield;
  readonly push: string; // knockback in words, for the inventory
  readonly card: RewardCard;
}

export interface StickAirSample {
  readonly inner: THREE.Vector3; // world
  readonly outer: THREE.Vector3;
  age: number;
}

export interface StickSpot {
  readonly id: string;
  readonly region: number;
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
}

export interface StickConfig {
  readonly levels: readonly [StickLevel, ...StickLevel[]];
  readonly air: {
    readonly from: number;
    readonly to: number;
    readonly lifetime: number;
    readonly opacity: number;
    readonly taper: number;
    readonly lead: number;
  };
  readonly ground: {
    readonly spots: readonly StickSpot[];
    readonly scale: number;
    readonly length: number;
    readonly lift: number;
    readonly reach: number;
    readonly glintRadius: number;
    readonly glintsAlong: readonly number[];
  };
}

export interface GroundSticksSetup {
  readonly scene: THREE.Scene;
  readonly heightField: HeightField;
  readonly model: THREE.Object3D;
  readonly snowLift: () => number;
}
