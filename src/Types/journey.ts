import type Exploration from '../Game/Systems/Exploration/Exploration';
import type Inventory from '../Game/Systems/Inventory/Inventory';
import type Loadout from '../Game/Systems/Loadout/Loadout';
import type RegionUnlock from '../Game/Systems/RegionUnlock/RegionUnlock';
import type ShrineKeys from '../Game/Systems/ShrineKeys/ShrineKeys';
import type Chests from '../Game/World/Chests/Chests';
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
  | 'masks'
  | 'recipes'
  | 'explored';

export type CompletionCounts = Readonly<
  Record<CompletionId, { readonly done: number; readonly total: number }>
>;

export interface CompletionSources {
  readonly regionUnlock: RegionUnlock | null;
  readonly shrineKeys: ShrineKeys | null;
  readonly chests: Chests | null;
  readonly loadout: Loadout | null;
  readonly inventory: Inventory;
  readonly exploration: Exploration;
  readonly isQuestDone: (id: QuestId) => boolean;
}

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
