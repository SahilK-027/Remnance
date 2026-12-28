import type { Action } from './input';
import type { WeaponId } from './loadout';

export type WheelItemId =
  | 'weapon'
  | 'glider'
  | 'scope'
  | 'photo'
  | 'map'
  | 'inventory'
  | 'torch';

export interface WheelItem {
  readonly id: WheelItemId;
  readonly icon: string; // hud_icons.svg symbol, on the Tab button
  readonly art: string; // hud_icons.svg symbol, on the wheel
  readonly color: string;
  readonly action: Action;
  readonly label: string;
  readonly use: string;
  readonly stop: string; // shown instead of `use` while the tool is in use
  readonly lockedNote?: string; // replaces the shared one
}

export interface WheelItemView {
  readonly isUnlocked: boolean;
  readonly isUsable: boolean;
  readonly isActive: boolean;
  readonly note?: string | undefined; // why it cannot be used now
  readonly label?: string; // replaces the item's own label
  readonly icon?: string; // replaces the item's own icon
  readonly art?: string; // replaces the item's own art
}

export type WheelViews = Readonly<Record<WheelItemId, WheelItemView>>;

export interface ToolWheelConfig {
  readonly items: readonly WheelItem[]; // clockwise from the top
  readonly lockedNote: string;
  readonly weaponLabels: Readonly<Record<WeaponId, string>>;
  readonly weaponIcons: Readonly<Record<WeaponId, string>>; // hud_icons.svg symbols
  readonly weaponArts: Readonly<Record<WeaponId, string>>; // hud_icons.svg symbols
  readonly busyNote: string;
  readonly innerRadius: number; // svg units, the dial is 200 wide
  readonly outerRadius: number;
  readonly gap: number;
  readonly iconSize: number;
  readonly lift: number; // svg units the chosen slice moves out
}

export interface ToolWheelEvents {
  opened: undefined;
  closed: undefined;
  moved: undefined;
  denied: undefined;
  picked: WheelItemId;
}
