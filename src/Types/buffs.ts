import type { HudIcon } from './hud';

export type BuffId = 'swim' | 'fleet' | 'mending' | 'guard' | 'steady' | 'soar';

export type FoodTrait = BuffId | 'wind'; // wind is instant extra stamina, every other trait a timed buff

export type BuffTimes = Readonly<Partial<Record<BuffId, number>>>;

export interface Buff {
  readonly name: string;
  readonly effect: string;
  readonly icon: HudIcon;
  readonly color: string;
  readonly scale: number; // multiplier on the stat the buff touches
}

export interface BuffsConfig {
  readonly cookedTime: number;
  readonly rawTime: number;
  readonly maxActive: number;
  readonly maxPerDish: number; // buffs one dish can carry, first added win
  readonly warnTime: number;
  readonly toastHold: number;
  readonly fullText: string;
  readonly tipHold: number;
  readonly discoverTip: string;
  readonly discoverMany: string;
  readonly wind: { readonly name: string; readonly effect: string };
  readonly list: Readonly<Record<BuffId, Buff>>;
}

export interface BuffFit {
  readonly kept: readonly BuffId[];
  readonly dropped: readonly BuffId[];
}

export interface PlayerBuffsEvents {
  added: { id: BuffId; time: number; source: string };
  ended: BuffId;
  cleared: undefined;
  triggered: BuffId;
}

export interface BuffChip {
  readonly element: HTMLElement;
  readonly bar: SVGElement;
  readonly time: HTMLElement;
  total: number;
  shown: number;
}
