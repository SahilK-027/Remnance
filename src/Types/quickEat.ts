import type { QuickFood } from './inventory';

export interface QuickFoodLook {
  readonly name: string;
  readonly icon: string; // url
  readonly note: string; // what eating it gives, one short line
}

export interface QuickEatView {
  readonly foods: readonly QuickFood[];
  readonly current: QuickFood | null;
  readonly progress: number; // 0..1 of the bite under way, 0 when idle
  readonly isLow: boolean; // hearts low enough to nudge the player to eat
  readonly isShown: boolean;
}

export interface QuickEatEvents {
  eat: string; // quick food key
  picked: string; // quick food key
  opened: undefined;
}
