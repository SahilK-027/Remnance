import type * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import type EventEmitter from '../Game/Core/EventEmitter';
import type Archery from '../Game/Systems/Archery/Archery';
import type Cooking from '../Game/Systems/Inventory/Cooking';
import type Inventory from '../Game/Systems/Inventory/Inventory';
import type Loadout from '../Game/Systems/Loadout/Loadout';
import type RegionUnlock from '../Game/Systems/RegionUnlock/RegionUnlock';
import type ShrineKeys from '../Game/Systems/ShrineKeys/ShrineKeys';
import type TravelTracker from '../Game/Systems/Travel/TravelTracker';
import type FoodModels from '../Game/UI/Inventory/FoodModels';
import type ItemPreview from '../Game/UI/Inventory/ItemPreview';
import type PreviewModels from '../Game/UI/Inventory/PreviewModels';
import type Calendar from '../Game/World/Seasons/Calendar';
import type { ArrowKind, ArrowPreviewKit } from './archery';
import type { BuffFit, BuffId, BuffTimes, FoodTrait } from './buffs';
import type { CompletionCounts, QuestId } from './journey';
import type {
  CompanionId,
  HandWeaponId,
  OutfitAsset,
  OutfitId,
  WeaponId,
} from './loadout';
import type { MaskId, MaskShape } from './masks';
import type { TravelField } from './travel';
import type { WolfCoat } from './wolves';

export type FoodVessel = 'skewer' | 'bowl' | 'cup' | 'plate' | 'pie';

export type FoodCategory = 'meat' | 'fish' | 'mush' | 'fruit' | 'nut';

export interface FoodInfo {
  readonly id: string;
  readonly name: string;
  readonly source: string;
  readonly tags: readonly string[];
  readonly text: string;
  readonly icon: string;
}

export interface Ingredient {
  readonly category: FoodCategory;
  readonly heal: number; // hearts eaten raw, before the cook multiplier
  readonly isRaw: boolean; // can be eaten without cooking
  readonly refills: boolean;
  readonly trait: FoodTrait | null;
}

export interface Recipe {
  readonly id: string;
  readonly name: string;
  readonly need: readonly FoodCategory[];
  readonly ingredient?: string; // a food id the pot must hold, for a dish named after one animal
  readonly only: boolean;
  readonly vessel: FoodVessel;
  readonly bonus: number; // hearts
  readonly text: string;
}

export interface Dish {
  readonly recipe: Recipe;
  readonly hearts: number;
  readonly stamina: number;
  readonly gold: boolean;
  readonly refills: boolean;
  readonly buffs: BuffTimes;
  readonly options: readonly BuffId[];
}

export interface DishStack {
  readonly id: string;
  readonly hearts: number;
  readonly keys: readonly string[];
  readonly buffs: readonly BuffId[];
  count: number;
}

export interface InventorySave {
  readonly food: Readonly<Record<string, number>>; // food id → count
  readonly dishes: readonly DishStack[];
  readonly known: readonly string[];
  readonly found: readonly string[]; // food ids picked up at least once
  readonly traits: readonly FoodTrait[];
  readonly pinned: string | null;
}

export type QuickFood =
  | {
      readonly kind: 'raw';
      readonly key: string;
      readonly id: string;
      readonly count: number;
    }
  | {
      readonly kind: 'dish';
      readonly key: string;
      readonly stack: DishStack;
      readonly count: number;
    };

export interface InventoryEvents {
  change: undefined;
}

export interface FoodEffect {
  readonly hearts: number;
  readonly stamina: number;
  readonly gold: boolean;
  readonly refills: boolean;
  readonly buffs: BuffTimes;
  readonly name: string;
}

export type BagEntry =
  | { readonly kind: 'ingredient'; readonly id: string; readonly left: number }
  | { readonly kind: 'dish'; readonly stack: DishStack };

export interface FoodTabParts {
  readonly root: HTMLElement;
  readonly preview: ItemPreview;
  readonly models: PreviewModels;
  readonly sources: () => PreviewSources;
  readonly inventory: Inventory;
  readonly cooking: Cooking;
  readonly canEat: (food: FoodEffect) => boolean;
  readonly fitBuffs: (times: BuffTimes) => BuffFit;
  readonly eat: (food: FoodEffect) => void;
  readonly events: EventEmitter<InventoryMenuEvents>;
}

export interface InventoryMenuEvents {
  opened: undefined;
  closed: undefined;
  jump: 'map' | 'system';
  calendar: undefined;
  showOnMap: { readonly x: number; readonly z: number } | null; // null opens the map on Inyo
  potAdded: undefined;
  cookStarted: undefined;
  cooked: undefined;
  denied: undefined;
  dishIconReady: undefined;
}

export type InventoryCategory =
  | 'journey'
  | 'food'
  | 'weapons'
  | 'companions'
  | 'outfits'
  | 'album'
  | 'guide';

export type PickCategory = 'weapons' | 'companions' | 'outfits';

export interface CategoryInfo {
  readonly id: InventoryCategory;
  readonly label: string;
  readonly icon: string;
  readonly verb: string | null; // bottom bar Select label, null hides it
}

export type GuideFlag = 'always' | CompanionId;

export type FoodFact =
  | { readonly trait: FoodTrait }
  | { readonly recipe: string };

export interface GuideRule {
  readonly name: string;
  readonly learn: GuideFlag | FoodFact;
  readonly hint: string;
  readonly rule: string;
  readonly keys: readonly (readonly [string, string])[]; // key cap, label
  readonly steps: readonly string[];
}

export interface GuideSection {
  readonly id: string;
  readonly icon: string;
  readonly rules: readonly GuideRule[];
}

export interface CompanionInfo {
  readonly id: CompanionId;
  readonly name: string;
  readonly kind: string;
  readonly personality: string;
  readonly earn: string;
  readonly icon: string;
  readonly abilities: readonly {
    readonly icon: string;
    readonly name: string;
    readonly key: string | null;
    readonly line: string;
  }[];
}

export interface ArrowInfo {
  readonly id: ArrowKind;
  readonly name: string;
  readonly blurb: string;
  readonly bats: string; // how many of a group one arrow defeats
  readonly earn: string;
}

export interface WeaponInfo {
  readonly id: WeaponId;
  readonly range: 'close' | 'long';
  readonly earn: readonly [string, string]; // title, how
}

export interface OutfitInfo {
  readonly id: OutfitId;
  readonly text: string;
  readonly tag:
    | 'Starter'
    | 'Season'
    | 'Companion'
    | 'Event'
    | 'Explorer'
    | 'Finale';
  readonly earn: string;
}

export interface TravelGoal {
  readonly field: TravelField;
  readonly metres: number;
}

export interface PreviewSources {
  readonly inyo: GLTF | null;
  readonly faces: THREE.Texture | null; // Inyo's eyes and mouths
  readonly baseMaps: ReadonlyMap<THREE.Material, THREE.Texture | null>;
  readonly mavi: GLTF | null;
  readonly reva: GLTF | null;
  readonly shio: GLTF | null;
  readonly wolf: GLTF | null;
  readonly horo: GLTF | null;
  readonly kuma: GLTF | null;
  readonly coat: THREE.Texture | null;
  readonly mask: (id: MaskId) => MaskShape | null; // null while loading
  readonly arrowKit: ArrowPreviewKit | null;
  readonly bow: GLTF | null;
  readonly weapon: (id: HandWeaponId, level: number) => THREE.Object3D | null; // null while loading
  readonly outfitAsset: (id: OutfitId) => OutfitAsset | null; // null for the model's own look
  readonly outfitTexture: (id: OutfitId) => THREE.Texture | null; // null for the model's own look or while loading
  readonly hasOutfitTexture: (id: OutfitId) => boolean;
  readonly loadOutfit: (id: OutfitId) => Promise<void>;
  readonly releaseOutfit: (id: OutfitId) => void;
  readonly food: FoodModels | null;
  readonly steamPuff: THREE.Texture | null;
}

export interface InventoryWorld {
  readonly preview: PreviewSources;
  readonly keys: ShrineKeys | null;
  readonly regionUnlock: RegionUnlock | null;
  readonly shrineNames: readonly string[];
  readonly loadout: Loadout | null;
  readonly archery: Archery | null;
  readonly travel: TravelTracker;
  readonly calendar: Calendar;
  readonly hour: number;
  readonly clockText: string;
  readonly player: THREE.Vector3 | null;
  readonly isRiding: boolean; // on Horo, so he cannot be swapped out
  readonly tameableWolf: { readonly x: number; readonly z: number } | null;
  readonly kiroCoat: WolfCoat;
  readonly trackedKey: number | null;
  readonly isLearned: (flag: GuideFlag) => boolean;
  readonly knows: (fact: FoodFact) => boolean;
  readonly isSolved: (region: number) => boolean;
  readonly honeyAsked: { readonly count: number; readonly need: number } | null; // while Yuta waits for honeycombs
  readonly isQuestDone: (id: QuestId) => boolean;
  readonly completion: CompletionCounts;
  readonly track: (key: number) => void;
}

export interface PreviewPose {
  readonly pose: number;
  readonly tilt: number;
  readonly viewYaw: number;
  readonly lift: number;
  readonly fitScale: number; // baked icons only, the large view fits every model by its size
}

export interface PreviewItem {
  readonly holder: THREE.Group;
  readonly pose: PreviewPose;
  readonly size: THREE.Vector3; // of the whole animation, before the holder's scale
  readonly update: (delta: number, time: number, camera: THREE.Camera) => void;
  readonly dispose: () => void;
}

export interface BakeEntry {
  readonly key: string;
  readonly make: () => PreviewItem;
}
