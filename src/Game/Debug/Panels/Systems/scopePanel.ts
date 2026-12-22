import type { FolderApi } from 'tweakpane';
import type Loadout from '../../../Systems/Loadout/Loadout';

export function addScopePanel(
  parent: FolderApi,
  loadout: Loadout,
  toggleScope: () => void,
): void {
  const folder = parent.addFolder({ title: 'Scope (binoculars)' });
  const view = {
    get isUnlocked(): boolean {
      return loadout.gear.has('scope');
    },
    set isUnlocked(isUnlocked: boolean) {
      if (isUnlocked) loadout.earnGear('scope');
      else loadout.loseGear('scope');
    },
  };
  const unlocked = folder.addBinding(view, 'isUnlocked', { label: 'unlocked' });
  unlocked.on('change', () => {
    unlocked.element.querySelector('input')?.blur();
  });
  folder.addButton({ title: 'Unlock and open or close' }).on('click', () => {
    loadout.earnGear('scope');
    folder.refresh();
    toggleScope();
  });
}
