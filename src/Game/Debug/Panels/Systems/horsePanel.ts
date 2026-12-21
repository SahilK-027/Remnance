import type { FolderApi } from 'tweakpane';
import { CHESTS } from '../../../../Config/chests';
import { HORSE } from '../../../../Config/horse';
import type Horse from '../../../Systems/Horse/Horse';
import type Loadout from '../../../Systems/Loadout/Loadout';
import { addMaterialBinding } from '../materialBinding';

export function addHorsePanel(
  parent: FolderApi,
  horse: Horse,
  loadout: Loadout,
): void {
  const folder = parent.addFolder({ title: HORSE.name, expanded: false });

  const unlock = folder
    .addButton({ title: 'unlock (testing)', disabled: horse.isUnlocked })
    .on('click', () => {
      const reward = CHESTS.rewards.horo;
      horse.unlock();
      if (reward.kind === 'horo') loadout.earnOutfit(reward.outfit);
      unlock.disabled = true;
    });

  folder.addBinding(horse, 'isRiding', { label: 'riding', readonly: true });
  folder.addBinding(horse, 'isSwimming', { label: 'swimming', readonly: true });
  folder.addBinding(horse, 'speed', {
    readonly: true,
    format: (value: number): string => `${value.toFixed(2)} m/s`,
  });
  const resetMaterial = addMaterialBinding(folder, horse.group);

  folder.addButton({ title: 'Reset' }).on('click', () => {
    resetMaterial();
    folder.refresh();
  });
}
