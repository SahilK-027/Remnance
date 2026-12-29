import type * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import type Physics from '../Game/Core/Physics/Physics';
import type HeightField from '../Game/World/Terrain/HeightField';
import type { ArrowKind } from './archery';
import type { GearId, OutfitId } from './loadout';

export type RewardId =
  | 'bow'
  | 'glider'
  | 'scope'
  | 'goldcap'
  | 'fire'
  | 'frostcap'
  | 'trailrider'
  | 'horo'
  | 'venom'
  | 'lightning'
  | 'sword';

export type Reward =
  | { readonly kind: 'gear'; readonly gear: GearId }
  | { readonly kind: 'arrow'; readonly arrow: ArrowKind }
  | { readonly kind: 'outfit'; readonly outfit: OutfitId }
  | { readonly kind: 'food'; readonly food: string; readonly count: number }
  | {
      readonly kind: 'horo';
      readonly at: {
        readonly x: number;
        readonly z: number;
        readonly yaw: number;
      };
    };

export interface RewardCard {
  readonly kicker: string;
  readonly name: string;
  readonly stat: string | null;
  readonly text: string;
  readonly art: string;
}

export interface ChestSpot {
  readonly id: string;
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
  readonly reward: RewardId;
  readonly perched?: boolean;
  readonly sealed?: boolean;
}

export interface ChestGlowConfig {
  readonly color: number;
  readonly shafts: number;
  readonly height: number;
  readonly spread: number;
  readonly brightness: number;
  readonly baseWidth: number;
  readonly topWidth: number;
  readonly tilt: number;
  readonly coreRadius: number;
  readonly mouthHeight: number;
  readonly rise: { readonly start: number; readonly end: number };
  readonly fade: number;
}

export interface ChestsConfig {
  readonly layout: number;
  readonly legacyIds: Readonly<Record<string, string>>;
  readonly spots: readonly ChestSpot[];
  readonly reach: number;
  readonly sealedReach: number;
  readonly clip: string;
  readonly cardDelay: number;
  readonly lockTime: number;
  readonly openLid: {
    readonly halfWidth: number;
    readonly halfHeight: number;
    readonly halfDepth: number;
    readonly behind: number;
  };
  readonly shoveSpeed: number;
  readonly navRadius: number;
  readonly collider: {
    readonly halfWidth: number;
    readonly halfHeight: number;
    readonly halfDepth: number;
  };
  readonly glow: ChestGlowConfig;
  readonly rewards: Readonly<Record<RewardId, Reward>>;
  readonly cards: Readonly<Record<RewardId, RewardCard>>;
}

export interface ChestsSave {
  readonly opened: readonly string[];
  readonly unsealed: readonly string[];
  readonly layout?: number; // absent on saves from before the ids named their rewards
}

export interface ChestsSetup {
  readonly scene: THREE.Scene;
  readonly physics: Physics;
  readonly heightField: HeightField;
  readonly surfaceTop: (x: number, z: number) => number | null; // top of a spire or floating rock under x, z
  readonly model: GLTF;
  readonly save: ChestsSave | null;
}

export interface ChestsEvents {
  opening: ChestSpot;
  opened: ChestSpot;
  shoved: { readonly x: number; readonly z: number }; // the speed the lid moves her at, 0 once she is clear
}
