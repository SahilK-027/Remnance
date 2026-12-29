import { BLOCKED } from '../../../Config/blocked';
import { TOOL_WHEEL } from '../../../Config/toolWheel';
import type {
  BlockableItem,
  BlockReason,
  BlockState,
  CallBlockReason,
  CallState,
} from '../../../Types/blocked';
import type { WeaponId } from '../../../Types/loadout';

export function itemBlock(
  item: BlockableItem,
  state: BlockState,
): BlockReason | null {
  switch (item) {
    case 'weapon':
      if (state.isOnKuma) return 'ridingKuma';
      if (state.ridden) return 'riding';
      if (state.isInBoat && !state.isBow) return 'boat';
      if (state.isGliding) return 'gliding';
      return state.isSwimming ? 'swimming' : null;
    case 'glider':
      if (state.isGliding) return null;
      if (!state.canGlideHere) return 'maze';
      if (state.ridden) return 'riding';
      if (state.isInBoat) return 'boat';
      if (state.isSwimming) return 'swimming';
      return state.gliderWait > 0 ? 'cooling' : null;
    case 'scope':
      if (state.isInShrine) return 'shrine';
      if (state.isInHurdles) return 'hurdles';
      if (state.isGliding) return 'gliding';
      if (state.isSwimming) return 'swimming';
      return state.isAiming ? 'aiming' : null;
    case 'torch':
      if (state.isInBoat) return 'boat';
      if (state.isGliding) return 'gliding';
      return state.isSwimming ? 'swimming' : null;
  }
}

export function itemBlockText(
  item: BlockableItem,
  weapon: WeaponId | null,
  reason: BlockReason,
  state: BlockState,
): string {
  const name =
    item === 'weapon'
      ? TOOL_WHEEL.weaponLabels[weapon ?? 'stick'].toLowerCase()
      : BLOCKED.names[item];
  return BLOCKED.items[reason]
    .replace('{item}', name)
    .replace('{pet}', state.ridden ?? '')
    .replace('{left}', String(Math.ceil(state.gliderWait)));
}

export function callBlock(state: CallState): CallBlockReason | null {
  if (state.isInShrine) return 'shrine';
  if (state.isInBoat) return 'boat';
  if (state.isGliding) return 'gliding';
  return state.isDowned ? 'recovering' : null;
}

export function callBlockText(reason: CallBlockReason, pet: string): string {
  return BLOCKED.calls[reason].replace('{pet}', pet);
}
