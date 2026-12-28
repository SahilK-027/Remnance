import { FIELD_NOTICES } from '../../../Config/hud';
import { KEY_BINDINGS } from '../../../Config/input';
import { STICK } from '../../../Config/stick';
import { keyLabel } from '../../Utils/keyLabel';
import type Loadout from '../Loadout/Loadout';

export function stickCountText({ sticks, stickLevel }: Loadout): string {
  const { stickCount, stickNext } = FIELD_NOTICES;
  const found = sticks.size;
  const lead = stickCount
    .replace('{found}', String(found))
    .replace('{all}', String(STICK.ground.spots.length));
  const next = STICK.levels[stickLevel + 1];
  if (!next) return lead;
  return `${lead} ${stickNext.replace('{left}', String(next.need - found))}`;
}

export function firstStickText(isEquipped: boolean): string {
  const { stickPicked, stickWaiting } = FIELD_NOTICES;
  const { weapon, switchWeapon } = KEY_BINDINGS;
  return isEquipped
    ? stickPicked.replaceAll('{weapon}', keyLabel(weapon[0]))
    : stickWaiting.replace('{switch}', keyLabel(switchWeapon[0]));
}
