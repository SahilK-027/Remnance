import type SoundEngine from '../Game/Audio/SoundEngine';
import type Player from '../Game/Entities/Player/Player';
import type Cooking from '../Game/Systems/Inventory/Cooking';
import type Inventory from '../Game/Systems/Inventory/Inventory';
import type Notices from '../Game/UI/Notices/Notices';
import type QuickEat from '../Game/UI/QuickEat/QuickEat';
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
  empty: undefined;
  switched: undefined;
}

export interface Bite {
  readonly key: string;
  left: number; // time until it is eaten
  readonly hearts: number; // hers as it began, a hit since then stops it
}

export interface EatingState {
  readonly hasPlayBegun: boolean;
  readonly isBlocked: boolean; // paused, talking or in the bag
  readonly isAway: boolean; // travelling to or from a shrine
}

export interface EatingSetup {
  readonly player: () => Player | null;
  readonly inventory: Inventory;
  readonly cooking: Cooking;
  readonly quickEat: QuickEat;
  readonly notices: Notices;
  readonly sound: SoundEngine;
}
