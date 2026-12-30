import type { FolderApi } from 'tweakpane';
import type Rocks from '../../../World/Rocks/Rocks';
import { addMaterialBinding } from '../materialBinding';

export function addRocksPanel(parent: FolderApi, rocks: Rocks): void {
  const folder = parent.addFolder({ title: 'Rocks', expanded: false });
  const view = { showColliders: false };
  const format = (value: number): string => value.toFixed(0);
  const apply = (): void => {
    rocks.applyParams();
  };

  folder
    .addBinding(rocks.params, 'activeRadius', { min: 30, max: 200, step: 5 })
    .on('change', apply);
  folder.addBinding(view, 'showColliders').on('change', ({ value }) => {
    rocks.showColliders(value);
  });
  folder.addBinding(rocks, 'totalCount', { readonly: true, format });
  folder.addBinding(rocks, 'activeCount', { readonly: true, format });
  folder.addBinding(rocks, 'colliderCount', { readonly: true, format });

  const resetMaterial = addMaterialBinding(folder, rocks.group);

  folder.addButton({ title: 'Reset' }).on('click', () => {
    rocks.resetParams();
    resetMaterial();
    view.showColliders = false;
    folder.refresh();
  });
}
