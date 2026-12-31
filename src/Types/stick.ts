import type * as THREE from 'three';
import type Player from '../Game/Entities/Player/Player';
import type Lessons from '../Game/Systems/Lessons/Lessons';
import type GroundSticks from '../Game/Systems/Sword/GroundSticks';
import type HeightField from '../Game/World/Terrain/HeightField';
import type { HealthBarConfig } from './animals';
import type { RewardCard } from './chests';
import type { SwordWield } from './sword';
import type { SnowLift } from './trails';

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
    readonly faceWithin: number;
    readonly faceAside: number;
    readonly glintRadius: number;
    readonly glintsAlong: readonly number[];
  };
  readonly guide: {
    readonly near: { readonly from: number; readonly until: number };
    readonly edge: number;
    readonly arrow: Pick<
      HealthBarConfig,
      'lift' | 'within' | 'markSize' | 'grow'
    >;
    readonly bob: { readonly rise: number; readonly time: number };
  };
}

export interface GroundSticksSetup {
  readonly scene: THREE.Scene;
  readonly heightField: HeightField;
  readonly model: THREE.Object3D;
  readonly snowLift: SnowLift;
}

export interface StickGuideSetup {
  readonly scene: THREE.Scene;
  readonly camera: THREE.Camera;
  readonly player: Player;
  readonly lessons: Lessons;
  readonly sticks: GroundSticks;
  readonly isArmed: () => boolean;
  readonly isRegionOpen: (region: number) => boolean;
}
