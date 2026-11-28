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

  const moss = folder.addFolder({ title: 'Moss', expanded: false });
  const { params } = rocks;
  moss
    .addBinding(params.moss, 'amount', { min: 0, max: 1, step: 0.01 })
    .on('change', apply);
  moss
    .addBinding(params.moss, 'sharpness', { min: 0, max: 1, step: 0.01 })
    .on('change', apply);
  moss
    .addBinding(params.moss, 'noiseScale', { min: 0.5, max: 8, step: 0.1 })
    .on('change', apply);
  moss
    .addBinding(params.moss, 'detailScale', { min: 0.5, max: 6, step: 0.1 })
    .on('change', apply);

  const resetMaterial = addMaterialBinding(folder, rocks.group);

  folder.addButton({ title: 'Reset' }).on('click', () => {
    rocks.resetParams();
    resetMaterial();
    view.showColliders = false;
    folder.refresh();
  });
}
