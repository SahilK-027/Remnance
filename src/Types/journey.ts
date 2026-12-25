import type { MapIconKind } from './mainMap';

export type QuestId = 'rocks' | 'rings' | 'hurdles' | 'wolf' | 'bear';

export interface SideQuest {
  readonly id: QuestId;
  readonly name: string;
  readonly icon: string;
  readonly region: number | null; // null when it can be done in any region
  readonly mapIcon: MapIconKind | null; // null while it has no fixed place
  readonly reward: string;
  readonly text: string;
  readonly steps: readonly string[];
}

export type CompletionId =
  | 'shrines'
  | 'quests'
  | 'keys'
  | 'chests'
  | 'companions'
  | 'weapons'
  | 'arrows'
  | 'outfits'
  | 'recipes'
  | 'explored';

export type CompletionCounts = Readonly<
  Record<CompletionId, { readonly done: number; readonly total: number }>
>;

export interface CompletionPart {
  readonly id: CompletionId;
  readonly label: string;
  readonly xp: number; // for each one done
}

export interface LevelsConfig {
  readonly count: number;
  readonly curve: number; // above 1 makes later levels need more XP
}

export interface GameProgress {
  readonly percent: number;
  readonly xp: number;
  readonly maxXp: number;
  readonly level: number;
  readonly nextXp: number | null; // total XP for the next level, null at the top level
}
