import type { FolderApi } from 'tweakpane';
import { LOADOUT } from '../../../../Config/loadout';
import type { CompanionId } from '../../../../Types/loadout';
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
}
