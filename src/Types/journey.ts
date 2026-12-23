import type { MapIconKind } from './mainMap';

export type QuestId = 'rocks' | 'rings' | 'hurdles' | 'wolf';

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
  | 'explored';

export type CompletionCounts = Readonly<
  Record<CompletionId, { readonly done: number; readonly total: number }>
>;

export interface CompletionPart {
  readonly id: CompletionId;
  readonly label: string;
  readonly weight: number; // %, all parts add up to 100
}
