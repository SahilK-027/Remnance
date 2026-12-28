export type SwitcherId = 'arrows' | 'weapons' | 'food';

export interface SwitcherItem {
  readonly key: string;
  readonly name: string;
  readonly icon: string;
  readonly note: string;
  readonly tag: string; // corner text such as the count, empty to hide it
  readonly isLocked: boolean;
}

export interface SwitcherList {
  readonly items: readonly SwitcherItem[];
  readonly current: string | null;
}

export interface SwitcherPick {
  readonly id: SwitcherId;
  readonly key: string;
}

export interface SwitcherEvents {
  empty: SwitcherId; // nothing to choose from
  opened: undefined;
  moved: undefined;
  equipped: undefined;
  closed: undefined;
  picked: SwitcherPick;
}
