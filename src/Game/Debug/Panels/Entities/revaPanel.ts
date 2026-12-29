import type { FolderApi } from 'tweakpane';
import type Reva from '../../../Entities/Pets/Reva';
import { addMaterialBinding } from '../materialBinding';

export function addRevaPanel(parent: FolderApi, reva: Reva): void {
  const folder = parent.addFolder({ title: 'Reva', expanded: false });
  const view = {
    get state(): string {
      return reva.state;
    },
    get distance(): number {
      return reva.flight.distanceToPlayer;
    },
  };
  folder.addBinding(view, 'state', { readonly: true });
  folder.addBinding(view, 'distance', {
    label: 'to Inyo m',
    readonly: true,
    format: (value: number): string => value.toFixed(1),
  });

  folder.addButton({ title: 'Place beside Inyo' }).on('click', () => {
    reva.flight.placeBeside();
  });

  const resetMaterial = addMaterialBinding(folder, reva.root, 'reva');

  folder.addButton({ title: 'Reset' }).on('click', () => {
    resetMaterial();
    folder.refresh();
  });
}
