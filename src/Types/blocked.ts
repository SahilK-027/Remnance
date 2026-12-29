export type BlockableItem = 'weapon' | 'glider' | 'scope' | 'torch';

export type BlockReason =
  | 'riding'
  | 'ridingKuma'
  | 'boat'
  | 'gliding'
  | 'swimming'
  | 'aiming'
  | 'hurdles'
  | 'shrine'
  | 'maze'
  | 'cooling';

export type CallBlockReason = 'boat' | 'gliding' | 'shrine' | 'recovering';

export interface BlockState {
  readonly ridden: string | null; // name of the pet Inyo rides
  readonly isOnKuma: boolean;
  readonly isInBoat: boolean;
  readonly isGliding: boolean;
  readonly isSwimming: boolean;
  readonly isBow: boolean; // the bow is the chosen weapon, it works from the boat
  readonly isAiming: boolean;
  readonly isInHurdles: boolean;
  readonly isInShrine: boolean;
  readonly canGlideHere: boolean;
  readonly gliderWait: number;
}

export interface CallState {
  readonly isInBoat: boolean;
  readonly isGliding: boolean;
  readonly isInShrine: boolean;
  readonly isDowned: boolean;
}

export interface BlockedConfig {
  readonly names: Readonly<Record<Exclude<BlockableItem, 'weapon'>, string>>;
  readonly items: Readonly<Record<BlockReason, string>>; // {item}, {pet}, {left}
  readonly calls: Readonly<Record<CallBlockReason, string>>; // {pet}
}
