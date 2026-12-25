import type { GameProgress } from './journey';

export type EndingPhase = 'title' | 'cards' | 'roll' | 'thanks' | 'after';

export type EndingChoice = 'island' | 'title';

export interface CreditRow {
  readonly work: string;
  readonly who: string;
  readonly licence?: string;
}

export interface CreditSection {
  readonly kicker: string;
  readonly title: string;
  readonly rows: readonly CreditRow[];
}

export interface EndingItem {
  readonly id: EndingChoice;
  readonly label: string;
  readonly note: string;
}

export interface EndingStats {
  readonly shrines: string;
  readonly keys: number;
  readonly season: string;
  readonly day: number;
  readonly progress: GameProgress;
}

export interface EndingConfig {
  readonly musicLength: number;
  readonly titleTime: number;
  readonly cardTime: number;
  readonly thanksTime: number;
  readonly fastRate: number;
  readonly skipHold: number;
  readonly maxDelta: number;
  readonly roll: readonly CreditSection[];
  readonly items: readonly EndingItem[];
}

export interface EndingEvents {
  chosen: EndingChoice;
}
