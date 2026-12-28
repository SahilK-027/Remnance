import type { FolderApi } from 'tweakpane';
import { LOADOUT } from '../../../../Config/loadout';
import { OUTFITS } from '../../../../Config/outfits';
import { STICK } from '../../../../Config/stick';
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
      if (value !== 'kiro') loadout.earnCompanion(value);
      loadout.choose(value);
    });
  addStick(folder, loadout);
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

function addStick(folder: FolderApi, loadout: Loadout): void {
  const options = Object.fromEntries([
    ['None', 0],
    ...STICK.levels.map(({ card, need }) => [card.name, need]),
  ]) as Record<string, number>;
  const level = STICK.levels[loadout.stickLevel];
  const state = { stick: level?.need ?? 0 };
  folder
    .addBinding(state, 'stick', { label: 'stick level', options })
    .on('change', ({ value }) => {
      loadout.loseSticks();
      for (const { id } of STICK.ground.spots.slice(0, value))
        loadout.earnStick(id);
      if (value > 0) loadout.equip('stick');
    });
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
