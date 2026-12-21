import type { KIRO_OUTFIT_TEXTURES, OUTFIT_TEXTURES } from '../Config/outfits';
import type { ArrowKind } from './archery';

export type CompanionId = 'mavi' | 'reva' | 'shio' | 'kiro';
export type CompanionChoice = 'ok' | 'same' | 'locked' | 'unavailable';
export type GearId = 'bow' | 'glider';
export type OutfitId =
  | 'sunny'
  | 'blackmagic'
  | 'mavi'
  | 'reva'
  | 'jungle'
  | 'kiro'
  | 'spring'
  | 'monsoon'
  | 'autumn'
  | 'winter'
  | 'bloodmoon'
  | 'aurora'
  | 'trailrider';

export interface OutfitConfig {
  readonly name: string;
  readonly accent: readonly [number, number, number]; // 0 to 255, unlock panel rays
  readonly art: string | null; // reward card picture, null where the outfit comes on a companion's card
}

export interface LoadoutSave {
  readonly companion: CompanionId | null;
  readonly lockDay: number | null; // game day of the last manual choice
  readonly companions: readonly CompanionId[];
  readonly arrows: readonly ArrowKind[];
  readonly gear?: readonly GearId[]; // missing in saves from before chests
  readonly outfits?: readonly OutfitId[]; // missing in saves from before chests
  readonly outfit?: OutfitId; // worn, missing in saves from before outfits could be worn
  readonly fresh?: readonly FreshKey[]; // earned but not yet looked at in the inventory
}

export type FreshCategory = 'arrows' | 'companions' | 'outfits';

export type FreshKey = `${FreshCategory}:${string}`;

export interface LoadoutEvents {
  changed: undefined;
  joined: CompanionId; // newly earned
  outfit: OutfitId; // newly earned
  worn: OutfitId;
}

export interface LoadoutConfig {
  readonly companions: readonly CompanionId[]; // inventory order; the first earned comes out
  readonly birds: readonly CompanionId[]; // torch carriers
  readonly startCompanions: readonly CompanionId[];
  readonly startArrows: readonly ArrowKind[];
  readonly startGear: readonly GearId[];
  readonly startOutfits: readonly OutfitId[]; // owned without being earned, never written to the save
  readonly testingUnlocked: boolean; // with ?mode=debug, every companion but Kiro and every arrow kind from the start
}

export type OutfitAsset =
  | (typeof OUTFIT_TEXTURES)[keyof typeof OUTFIT_TEXTURES]
  | (typeof KIRO_OUTFIT_TEXTURES)[keyof typeof KIRO_OUTFIT_TEXTURES];
