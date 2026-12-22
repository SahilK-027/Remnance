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
  | 'embercap'
  | 'frostcap'
  | 'trailrider'
  | 'horo'
  | 'venom';

export type Reward =
  | { readonly kind: 'gear'; readonly gear: GearId }
  | { readonly kind: 'arrow'; readonly arrow: ArrowKind }
  | { readonly kind: 'outfit'; readonly outfit: OutfitId }
  | { readonly kind: 'food'; readonly food: string; readonly count: number } // inventory food id
  | {
      readonly kind: 'horo'; // Horo joins
      readonly at: {
        readonly x: number;
        readonly z: number;
        readonly yaw: number;
      }; // where he waits, rad
    };

export interface RewardCard {
  readonly kicker: string;
  readonly name: string;
  readonly stat: string | null; // what it does in two words, gear only
  readonly text: string;
  readonly art: string; // url of the reward icon
}

export interface ChestSpot {
  readonly id: string; // save key
  readonly x: number;
  readonly z: number;
  readonly yaw: number; // rad, the lid's front faces this way
  readonly reward: RewardId;
  readonly perched?: boolean; // stands on a spire or floating rock, not on the terrain
  readonly sealed?: boolean; // opens only once unsealed, by winning the trial it crowns
}

export interface ChestGlowConfig {
  readonly color: number;
  readonly shafts: number;
  readonly height: number; // m of the longest ray
  readonly spread: number; // m either side of centre the ray feet spread along the mouth
  readonly brightness: number; // peak alpha of one ray, rays add up where they cross
  readonly baseWidth: number; // m at the chest mouth
  readonly topWidth: number; // m at the shaft tip
  readonly tilt: number; // rad the outermost ray leans out from upright
  readonly coreRadius: number; // m of the soft glow inside the mouth
  readonly mouthHeight: number; // m above the chest's feet
  readonly rise: { readonly start: number; readonly end: number }; // s into the open clip the glow climbs to full
  readonly fade: number; // s from full to gone once the card closes
}

export interface ChestsConfig {
  readonly layout: number;
  readonly legacyIds: Readonly<Record<string, string>>;
  readonly spots: readonly ChestSpot[];
  readonly reach: number; // m from the chest centre Inyo can open it
  readonly clip: string;
  readonly cardDelay: number; // s into the open clip the reward card shows
  readonly lockTime: number; // s Inyo stands still while the lid opens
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
  readonly opened: readonly string[]; // spot ids
  readonly unsealed: readonly string[]; // sealed spot ids whose trial is won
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
  opening: ChestSpot; // the lid starts to move
  opened: ChestSpot; // time for the reward card
}
