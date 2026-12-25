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
  readonly news: string; // shown when it raises the level
}

export interface CompletionShare {
  readonly earned: number; // percent of the whole game
  readonly worth: number; // percent of the whole game
}

export type BadgeId =
  | 'stone'
  | 'bronze'
  | 'silver'
  | 'gold'
  | 'crystal'
  | 'legendary';

export interface BadgeTier {
  readonly id: BadgeId;
  readonly name: string;
  readonly from: number;
  readonly to: number;
  readonly art: string;
}

export type LevelUpKind = 'level' | 'badge' | 'legendary';

export interface LevelUpLook {
  readonly leave: number;
  readonly shards: number;
  readonly stars: number;
  readonly dust: number;
}

export interface LevelsConfig {
  readonly checkEvery: number;
  readonly allDone: string;
  readonly up: {
    readonly flight: number;
    readonly land: number;
    readonly looks: Readonly<Record<LevelUpKind, LevelUpLook>>;
  };
}

export interface LevelGain {
  readonly from: number;
  readonly to: number;
  readonly news: string;
}

export interface LevelTrackerEvents {
  set: number;
  changed: CompletionCounts;
  gained: LevelGain;
}

export interface LevelUpEvents {
  landed: number;
}

export interface ProgressPanelEvents {
  opened: undefined;
  closed: undefined;
}
