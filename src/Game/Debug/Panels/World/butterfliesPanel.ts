import type { FolderApi } from 'tweakpane';
import type Butterflies from '../../../World/Insects/Butterflies';
import { addMaterialBinding } from '../materialBinding';

export function addButterfliesPanel(
  parent: FolderApi,
  butterflies: Butterflies,
): void {
  const folder = parent.addFolder({ title: 'Butterflies', expanded: false });
  const { params } = butterflies;
  const format = (value: number): string => value.toFixed(0);
  const apply = (): void => {
    butterflies.applyParams();
  };

  folder.addBinding(params, 'visible');
  folder.addBinding(butterflies.lift, 'value', {
    label: 'lift',
    min: 0,
    max: 1,
    step: 0.01,
  });
  folder
    .addBinding(params, 'activeRadius', { min: 20, max: 150, step: 5 })
    .on('change', apply);
  folder.addBinding(butterflies, 'totalCount', { readonly: true, format });
  folder.addBinding(butterflies, 'drawnCount', { readonly: true, format });

  const scare = folder.addFolder({ title: 'Scare', expanded: false });
  scare.addBinding(params, 'scareRadius', {
    label: 'radius',
    min: 0,
    max: 20,
    step: 0.5,
  });
  scare
    .addBinding(params, 'scareHeight', {
      label: 'height',
      min: 0,
      max: 6,
      step: 0.25,
    })
    .on('change', apply);
  scare
    .addBinding(params, 'scareDistance', {
      label: 'distance',
      min: 0,
      max: 8,
      step: 0.25,
    })
    .on('change', apply);

  const resetMaterial = addMaterialBinding(folder, butterflies.mesh);

  folder.addButton({ title: 'Reset' }).on('click', () => {
    butterflies.resetParams();
    resetMaterial();
    folder.refresh();
  });
}
