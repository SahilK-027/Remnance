import type { FolderApi } from 'tweakpane';
import type Fireflies from '../../../World/Insects/Fireflies';
import { addMaterialBinding } from '../materialBinding';

export function addFirefliesPanel(
  parent: FolderApi,
  fireflies: Fireflies,
): void {
  const folder = parent.addFolder({ title: 'Fireflies', expanded: false });
  const { params, glow } = fireflies;
  const format = (value: number): string => value.toFixed(0);
  const apply = (): void => {
    fireflies.applyParams();
  };

  folder.addBinding(params, 'visible');
  folder
    .addBinding(params, 'activeRadius', { min: 20, max: 150, step: 5 })
    .on('change', apply);
  folder.addBinding(fireflies, 'totalCount', { readonly: true, format });
  folder.addBinding(fireflies, 'drawnCount', { readonly: true, format });

  const light = folder.addFolder({ title: 'Glow', expanded: false });
  light
    .addBinding(glow, 'emissiveIntensity', {
      label: 'lantern',
      min: 0,
      max: 10,
      step: 0.1,
    })
    .on('change', apply);
  light
    .addBinding(glow, 'selfLight', {
      label: 'self light',
      min: 0,
      max: 8,
      step: 0.1,
    })
    .on('change', apply);
  light
    .addBinding(glow, 'bodyLift', {
      label: 'body lift',
      min: 0,
      max: 1,
      step: 0.01,
    })
    .on('change', apply);
  light
    .addBinding(glow, 'shellInflate', {
      label: 'shell size',
      min: 0,
      max: 0.15,
      step: 0.001,
    })
    .on('change', apply);
  light
    .addBinding(glow, 'shellIntensity', {
      label: 'shell',
      min: 0,
      max: 4,
      step: 0.05,
    })
    .on('change', apply);
  light
    .addBinding(glow, 'haloSize', {
      label: 'halo size',
      min: 0.05,
      max: 1.5,
      step: 0.05,
    })
    .on('change', apply);
  light
    .addBinding(glow, 'haloIntensity', {
      label: 'halo',
      min: 0,
      max: 4,
      step: 0.05,
    })
    .on('change', apply);
  light
    .addBinding(glow, 'ember', { min: 0, max: 0.5, step: 0.01 })
    .on('change', apply);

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

  const resetMaterial = addMaterialBinding(folder, fireflies.mesh);

  folder.addButton({ title: 'Reset' }).on('click', () => {
    fireflies.resetParams();
    resetMaterial();
    folder.refresh();
  });
}
