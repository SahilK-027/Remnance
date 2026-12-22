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
import type { CompanionId, OutfitId } from './loadout';
import type { TravelField } from './travel';
import type { WolfCoat } from './wolves';

export type FoodVessel = 'skewer' | 'bowl' | 'cup' | 'plate' | 'pie';

export type FoodCategory = 'meat' | 'fish' | 'mush' | 'fruit' | 'nut';

export interface FoodInk {
  readonly color: string;
  readonly scale: number; // hull size against its mesh, 1 when the hull is pushed along normals
}

export interface FoodInfo {
  readonly id: string;
  readonly name: string;
  readonly source: string;
  readonly tags: readonly string[];
  readonly text: string;
  readonly icon: string; // url
}

export interface Ingredient {
  readonly category: FoodCategory;
  readonly heal: number; // hearts eaten raw, before the cook multiplier
  readonly isRaw: boolean; // can be eaten without cooking
  readonly refills: boolean; // refills the stamina wheel, raw or cooked
  readonly trait: FoodTrait | null;
}

export interface Recipe {
  readonly id: string;
  readonly name: string;
  readonly need: readonly FoodCategory[];
  readonly ingredient?: string; // a food id the pot must hold, for a dish named after one animal
  readonly only: boolean; // no other categories allowed
  readonly vessel: FoodVessel;
  readonly bonus: number; // hearts
  readonly text: string;
}

export interface Dish {
  readonly recipe: Recipe;
  readonly hearts: number;
  readonly stamina: number; // bonus rings
  readonly gold: boolean; // fills the golden heart
  readonly refills: boolean;
  readonly buffs: BuffTimes;
  readonly options: readonly BuffId[]; // every effect the pot's foods offer, in the order added
}

export interface DishStack {
  readonly id: string; // recipe id
  readonly hearts: number;
  readonly keys: readonly string[]; // ingredient food ids
  readonly buffs: readonly BuffId[]; // effects the dish carries, chosen when cooked
  count: number;
}

export interface InventorySave {
  readonly food: Readonly<Record<string, number>>; // food id → count
  readonly dishes: readonly DishStack[];
  readonly known: readonly string[]; // recipe ids cooked at least once
  readonly traits: readonly FoodTrait[]; // food effects felt at least once
  readonly pinned: string | null; // quick-eat food key, null until the player picks one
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
  readonly stamina: number; // bonus rings
  readonly gold: boolean;
  readonly refills: boolean; // stamina wheel to full
  readonly buffs: BuffTimes;
  readonly name: string; // what was eaten, shown as the buffs' source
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
}

export type InventoryCategory =
  | 'journey'
  | 'food'
  | 'arrows'
  | 'companions'
  | 'outfits'
  | 'guide';

export interface CategoryInfo {
  readonly id: InventoryCategory;
  readonly label: string;
  readonly icon: string; // symbol id in the icon sheet
  readonly verb: string | null; // bottom bar Select label, null hides it
}

export type GuideFlag =
  | 'always'
  | 'fell'
  | 'wolf'
  | 'kiro'
  | 'bats'
  | 'secondCompanion'
  | 'reva'
  | 'mavi'
  | 'boat'
  | 'glide'
  | 'route'
  | 'trial';

export type FoodFact =
  | { readonly trait: FoodTrait }
  | { readonly recipe: string };

export interface GuideRule {
  readonly name: string;
  readonly learn: GuideFlag | FoodFact;
  readonly hint: string; // how to learn it, shown while locked
  readonly rule: string;
  readonly keys: readonly (readonly [string, string])[]; // key cap, label
  readonly more: string;
  readonly at: string;
}

export interface GuideSection {
  readonly id: string;
  readonly icon: string;
  readonly rules: readonly GuideRule[];
}

export type CompanionEntryId = CompanionId | 'horo'; // Horo is ridden, never the day's companion

export interface CompanionInfo {
  readonly id: CompanionEntryId;
  readonly name: string;
  readonly kind: string;
  readonly blurb: string;
  readonly earn: string;
  readonly icon: string; // posed render for the tile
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
  readonly earn: string;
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
  readonly baseMaps: ReadonlyMap<THREE.Material, THREE.Texture | null>;
  readonly mavi: GLTF | null;
  readonly reva: GLTF | null;
  readonly shio: GLTF | null;
  readonly wolf: GLTF | null;
  readonly horo: GLTF | null;
  readonly coat: THREE.Texture | null; // Kiro's fur
  readonly arrowKit: ArrowPreviewKit | null;
  readonly outfitTexture: (id: OutfitId) => THREE.Texture | null; // null for the model's own look or while loading
  readonly hasOutfitTexture: (id: OutfitId) => boolean;
  readonly loadOutfit: (id: OutfitId) => Promise<void>;
  readonly releaseOutfit: (id: OutfitId) => void; // keeps the worn one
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
  readonly hasHoro: boolean; // earned in his trial
  readonly tameableWolf: { readonly x: number; readonly z: number } | null;
  readonly kiroCoat: WolfCoat;
  readonly trackedKey: number | null;
  readonly isLearned: (flag: GuideFlag) => boolean;
  readonly knows: (fact: FoodFact) => boolean;
  readonly isSolved: (region: number) => boolean;
  readonly track: (key: number) => void;
}

export interface PreviewPose {
  readonly pose: number; // rad, icon bake turn
  readonly tilt: number; // rad nose-up
  readonly viewYaw: number; // rad, live view turn
  readonly lift: number;
  readonly fitScale: number;
  readonly viewScale: number;
  readonly viewShiftX: number; // NDC
}

export interface PreviewItem {
  readonly holder: THREE.Group;
  readonly pose: PreviewPose;
  readonly isTall: boolean;
  readonly update: (delta: number, time: number, camera: THREE.Camera) => void;
  readonly dispose: () => void;
}

export interface BakeEntry {
  readonly key: string;
  readonly make: () => PreviewItem;
}
