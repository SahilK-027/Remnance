import type { FolderApi } from 'tweakpane';
import { LOADOUT } from '../../../../Config/loadout';
import { OUTFITS } from '../../../../Config/outfits';
import type { CompanionId, OutfitId } from '../../../../Types/loadout';
import type Loadout from '../../../Systems/Loadout/Loadout';

export function addLoadoutPanel(parent: FolderApi, loadout: Loadout): void {
  const folder = parent.addFolder({ title: 'Loadout', expanded: false });
  const state: { companion: CompanionId | 'none' } = {
    companion: loadout.companion ?? 'none',
  };
  const options = Object.fromEntries(LOADOUT.companions.map((id) => [id, id]));
  folder
    .addBinding(state, 'companion', { options })
    .on('change', ({ value }) => {
      if (value === 'none') return;
      loadout.unlockDay();
      loadout.earnCompanion(value);
      loadout.choose(value);
    });
  const view = {
    get arrows(): string {
      return [...loadout.arrows].join(', ');
    },
    get locked(): boolean {
      return loadout.isLocked;
    },
  };
  folder.addBinding(view, 'arrows', { readonly: true });
  folder.addBinding(view, 'locked', { label: 'chosen today', readonly: true });
  addOutfits(folder, loadout);
}

function addOutfits(parent: FolderApi, loadout: Loadout): void {
  const folder = parent.addFolder({ title: 'Outfits', expanded: false });
  const ids = Object.keys(OUTFITS) as OutfitId[];
  const state = { outfit: loadout.outfit };
  const options = Object.fromEntries(ids.map((id) => [OUTFITS[id].name, id]));
  const wear = folder
    .addBinding(state, 'outfit', { label: 'wear', options })
    .on('change', ({ value }) => {
      loadout.earnOutfit(value);
      loadout.wear(value);
    });
  folder.addButton({ title: 'Earn all' }).on('click', () => {
    for (const id of ids) loadout.earnOutfit(id);
  });
  folder.addButton({ title: 'Reset' }).on('click', () => {
    state.outfit = 'sunny';
    loadout.wear('sunny');
    wear.refresh();
  });
}
