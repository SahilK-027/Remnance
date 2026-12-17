import type { OutfitId } from './loadout';
import type { Season } from './seasons';

export type WitnessedEvent = 'bloodMoon' | 'aurora';

export interface AchievementsSave {
  readonly season: Season | null; // season lived from its first day, null when joined part way
  readonly days: number; // days of that season seen turn over
}

export interface WitnessOutfit {
  readonly event: WitnessedEvent;
  readonly outfit: OutfitId;
  readonly reason: string;
}

export interface FinaleOutfit {
  readonly outfit: OutfitId;
  readonly reason: string;
}

export interface AchievementsConfig {
  readonly poll: number; // s between event checks
  readonly witnessShare: number; // share of an event watched outside a shrine that earns it
  readonly seasonOutfits: Readonly<Record<Season, OutfitId>>;
  readonly seasonNames: Readonly<Record<Season, string>>;
  readonly seasonReason: string; // {season} filled in
  readonly witness: readonly WitnessOutfit[];
  readonly finale: FinaleOutfit; // earned when the last shrine wakes
}

export interface EarnedOutfit {
  readonly outfit: OutfitId;
  readonly reason: string;
}

export interface AchievementsEvents {
  earned: EarnedOutfit;
}
