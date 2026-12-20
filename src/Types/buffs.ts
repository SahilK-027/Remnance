import type { HudIcon } from './hud';

export type BuffId = 'swim' | 'fleet' | 'mending' | 'guard' | 'steady' | 'soar';

export type FoodTrait = BuffId | 'wind'; // wind is instant extra stamina, every other trait a timed buff

export type BuffTimes = Readonly<Partial<Record<BuffId, number>>>; // s per buff

export interface Buff {
  readonly name: string;
  readonly effect: string; // what it does, for toasts and the tooltip
  readonly icon: HudIcon;
  readonly color: string;
  readonly scale: number; // multiplier on the stat the buff touches
}

export interface BuffsConfig {
  readonly cookedTime: number; // s a buff from a dish lasts
  readonly rawTime: number; // s a buff from a raw bite lasts
  readonly maxActive: number; // buffs running at once
  readonly maxPerDish: number; // buffs one dish can carry, first added win
  readonly warnTime: number; // s left when the HUD icon starts blinking
  readonly toastHold: number; // s
  readonly tipHold: number; // s the first-time tip stays
  readonly discoverTip: string;
  readonly discoverMany: string; // {name} and {effect} filled in
  readonly wind: { readonly name: string; readonly effect: string };
  readonly list: Readonly<Record<BuffId, Buff>>;
}

export interface BuffFit {
  readonly kept: readonly BuffId[];
  readonly dropped: readonly BuffId[]; // no free slot
}

export interface PlayerBuffsEvents {
  added: { id: BuffId; time: number; source: string };
  ended: BuffId;
  cleared: undefined;
  triggered: BuffId; // a one-off moment the buff made a difference
}

export interface BuffChip {
  readonly element: HTMLElement;
  readonly bar: SVGElement;
  readonly time: HTMLElement;
  total: number; // s the timer started from
  shown: number; // whole s on screen, -1 before the first draw
}
