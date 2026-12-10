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
  readonly shrines: string; // "3 / 3"
  readonly keys: number;
  readonly season: string;
  readonly day: number;
}

export interface EndingConfig {
  readonly musicLength: number; // s, the whole sequence lasts exactly this long
  readonly titleTime: number; // s
  readonly cardTime: number; // s per lead card
  readonly thanksTime: number; // s
  readonly fastRate: number; // speed while Space is held
  readonly skipHold: number; // s Escape is held to skip
  readonly maxDelta: number; // s
  readonly roll: readonly CreditSection[];
  readonly items: readonly EndingItem[];
}

export interface EndingEvents {
  chosen: EndingChoice;
}
