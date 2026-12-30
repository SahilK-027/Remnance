import type { FolderApi } from 'tweakpane';
import { MASKS } from '../../../../Config/masks';
import type { MaskId } from '../../../../Types/masks';
import type Loadout from '../../../Systems/Loadout/Loadout';

export function addMasksPanel(
  parent: FolderApi,
  loadout: Loadout,
  goTo: (id: MaskId) => void,
): void {
  const folder = parent.addFolder({ title: 'Masks', expanded: false });
  const view = {
    get found(): string {
      return `${String(loadout.masks.size)} of ${String(MASKS.list.length)}`;
    },
  };
  folder.addBinding(view, 'found', { readonly: true });
  for (const { id, name } of MASKS.list)
    folder.addButton({ title: `Go to ${name}` }).on('click', () => {
      goTo(id);
    });
  folder.addButton({ title: 'Find all' }).on('click', () => {
    for (const { id } of MASKS.list) loadout.earnMask(id);
  });
  folder.addButton({ title: 'Put all back' }).on('click', () => {
    loadout.loseMasks();
  });
}
