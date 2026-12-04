import type { FolderApi } from 'tweakpane';
import type Reva from '../../../Entities/Pets/Reva';
import { addMaterialBinding } from '../materialBinding';
import { addTorchPanel } from './torchPanel';

export function addRevaPanel(parent: FolderApi, reva: Reva): void {
  const folder = parent.addFolder({ title: 'Reva', expanded: false });
  const view = {
    get state(): string {
      return reva.state;
    },
    get order(): string {
      return reva.isAsking ? 'asking' : (reva.order ?? '-');
    },
    get distance(): number {
      return reva.flight.distanceToPlayer;
    },
  };
  folder.addBinding(view, 'state', { readonly: true });
  folder.addBinding(view, 'order', { readonly: true });
  folder.addBinding(view, 'distance', {
    label: 'to Inyo m',
    readonly: true,
    format: (value: number): string => value.toFixed(1),
  });

  folder.addButton({ title: 'Answer hunt' }).on('click', () => {
    reva.answer('hunt');
  });
  folder.addButton({ title: 'Answer stay' }).on('click', () => {
    reva.answer('stay');
  });
  folder.addButton({ title: 'Place beside Inyo' }).on('click', () => {
    reva.flight.placeBeside();
  });

  addTorchPanel(folder, reva.torch);

  const resetMaterial = addMaterialBinding(folder, reva.root, 'reva');

  folder.addButton({ title: 'Reset' }).on('click', () => {
    resetMaterial();
    folder.refresh();
  });
}
