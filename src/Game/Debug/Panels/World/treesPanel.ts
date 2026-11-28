import type { FolderApi } from 'tweakpane';
import type Trees from '../../../World/Trees/Trees';
import { addMaterialBinding } from '../materialBinding';

export function addTreesPanel(parent: FolderApi, trees: Trees): void {
  const folder = parent.addFolder({ title: 'Trees', expanded: false });
  const format = (value: number): string => value.toFixed(0);
  const apply = (): void => {
    trees.applyParams();
  };
  const { params } = trees;
  const view = { showColliders: false, showLevelRings: false };

  const loading = folder.addFolder({ title: 'Loading', expanded: false });
  loading
    .addBinding(params, 'radiusGround', { min: 40, max: 500, step: 10 })
    .on('change', apply);
  loading
    .addBinding(params, 'radiusPeak', { min: 40, max: 600, step: 10 })
    .on('change', apply);
  loading.addBinding(trees, 'loadRadius', { readonly: true, format });
  loading.addBinding(trees, 'loadedClusterCount', { readonly: true, format });

  const detail = folder.addFolder({ title: 'Detail', expanded: false });
  detail.addBinding(params, 'near', { min: 20, max: 300, step: 5 });
  detail.addBinding(params, 'far', { min: 40, max: 500, step: 5 });
  detail.addBinding(params, 'cull');
  detail.addBinding(view, 'showLevelRings').on('change', ({ value }) => {
    trees.showLevelRings(value);
  });

  const wind = folder.addFolder({ title: 'Wind', expanded: false });
  wind.addBinding(params, 'windSpeed', { min: 0, max: 30, step: 0.5 });

  folder.addBinding(trees, 'totalCount', { readonly: true, format });
  folder.addBinding(trees, 'drawnCount', { readonly: true, format });
  folder.addBinding(view, 'showColliders').on('change', ({ value }) => {
    trees.showColliders(value);
  });
  folder.addBinding(trees, 'colliderCount', { readonly: true, format });

  const resetMaterial = addMaterialBinding(folder, trees.group);

  folder.addButton({ title: 'Reset' }).on('click', () => {
    trees.resetParams();
    resetMaterial();
    view.showColliders = false;
    view.showLevelRings = false;
    folder.refresh();
  });
}
