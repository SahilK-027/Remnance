import type { ArrowKind } from './archery';

export type CompanionId = 'mavi' | 'reva' | 'shio' | 'kiro';
export type CompanionChoice = 'ok' | 'same' | 'locked' | 'unavailable';
export type GearId = 'bow' | 'glider';
export type OutfitId = 'blackmagic' | 'mavi' | 'reva' | 'jungle';

export interface LoadoutSave {
  readonly companion: CompanionId | null;
  readonly lockDay: number | null; // game day of the last manual choice
  readonly companions: readonly CompanionId[];
  readonly arrows: readonly ArrowKind[];
  readonly gear?: readonly GearId[]; // missing in saves from before chests
  readonly outfits?: readonly OutfitId[]; // missing in saves from before chests
}

export interface LoadoutEvents {
  changed: undefined;
  joined: CompanionId; // newly earned
}

export interface LoadoutConfig {
  readonly companions: readonly CompanionId[]; // inventory order; the first earned comes out
  readonly birds: readonly CompanionId[]; // torch carriers
  readonly startCompanions: readonly CompanionId[];
  readonly startArrows: readonly ArrowKind[];
  readonly startGear: readonly GearId[];
  readonly testingUnlocked: boolean; // everything but Kiro unlocked until the travel tracker and shrines exist
}
