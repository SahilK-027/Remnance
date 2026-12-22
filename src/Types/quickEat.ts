import type { QuickFood } from './inventory';

export interface QuickFoodLook {
  readonly name: string;
  readonly icon: string;
  readonly note: string;
}

export interface QuickEatView {
  readonly foods: readonly QuickFood[];
  readonly current: QuickFood | null;
  readonly progress: number; // 0..1 of the bite under way, 0 when idle
  readonly isLow: boolean;
  readonly isShown: boolean;
}

export interface QuickEatEvents {
  eat: string;
  picked: string;
  opened: undefined;
}
