import type { KIRO_OUTFIT_TEXTURES, OUTFIT_TEXTURES } from '../Config/outfits';
import type { ArrowKind } from './archery';
import type { MaskId } from './masks';

export type CompanionId = 'mavi' | 'reva' | 'shio' | 'kiro' | 'horo' | 'kuma';
export type CompanionChoice = 'ok' | 'same' | 'locked' | 'unavailable';
export type GearId = 'bow' | 'glider' | 'scope' | 'sword' | 'bone';
export type WeaponId = 'stick' | 'bone' | 'sword' | 'bow';
export type HandWeaponId = Exclude<WeaponId, 'bow'>;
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
  readonly lockDay: number | null;
  readonly companions: readonly CompanionId[];
  readonly arrows: readonly ArrowKind[];
  readonly gear?: readonly GearId[]; // missing in saves from before chests
  readonly outfits?: readonly OutfitId[]; // missing in saves from before chests
  readonly outfit?: OutfitId; // worn, missing in saves from before outfits could be worn
  readonly masks?: readonly MaskId[]; // missing in saves from before masks
  readonly mask?: MaskId | null; // worn
  readonly sticks?: readonly string[]; // spots picked up, missing in saves from before sticks
  readonly weapon?: WeaponId | null; // equipped, missing in saves from before weapons could be chosen
  readonly fresh?: readonly FreshKey[];
  readonly resting?: CompanionId | null; // the companion she unequipped, null while one is with her
  readonly untried?: readonly CompanionId[]; // missing in saves from before new companions skipped the wait
}

export type FreshCategory =
  | 'weapons'
  | 'arrows'
  | 'companions'
  | 'outfits'
  | 'masks';

export type FreshKey = `${FreshCategory}:${string}`;

export interface LoadoutEvents {
  changed: undefined;
  joined: CompanionId;
  outfit: OutfitId;
  worn: OutfitId;
  masked: MaskId | null;
}

export interface LoadoutConfig {
  readonly weapons: readonly WeaponId[]; // the order the switch key goes through
  readonly companions: readonly CompanionId[];
  readonly startCompanions: readonly CompanionId[];
  readonly startArrows: readonly ArrowKind[];
  readonly startGear: readonly GearId[];
  readonly startOutfits: readonly OutfitId[]; // owned without being earned, never written to the save
  readonly testingUnlocked: boolean;
}

export type OutfitAsset =
  | (typeof OUTFIT_TEXTURES)[keyof typeof OUTFIT_TEXTURES]
  | (typeof KIRO_OUTFIT_TEXTURES)[keyof typeof KIRO_OUTFIT_TEXTURES];
