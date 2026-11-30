import type { FolderApi } from 'tweakpane';
import type Mountains from '../../../World/Mountains/Mountains';
import { addMaterialBinding } from '../materialBinding';

export function addMountainsPanel(
  parent: FolderApi,
  mountains: Mountains,
): void {
  const folder = parent.addFolder({ title: 'Mountains', expanded: false });
  const { params } = mountains;
  const format = (value: number): string => value.toFixed(0);
  const apply = (): void => {
    mountains.applyParams();
  };

  folder.addBinding(mountains, 'triangleCount', { readonly: true, format });

  const snow = folder.addFolder({ title: 'Snow', expanded: false });
  snow
    .addBinding(params, 'coverage', { min: 0, max: 1, step: 0.01 })
    .on('change', apply);
  snow
    .addBinding(params, 'sharpness', { min: 0, max: 1, step: 0.01 })
    .on('change', apply);
  snow
    .addBinding(params, 'noiseScale', { min: 0.002, max: 0.06, step: 0.002 })
    .on('change', apply);

  const haze = folder.addFolder({ title: 'Haze', expanded: false });
  haze.addBinding(params, 'followAtmosphere').on('change', apply);
  haze
    .addBinding(params, 'desaturate', { min: 0, max: 1, step: 0.01 })
    .on('change', apply);
  haze
    .addBinding(params, 'flatten', { min: 0, max: 1, step: 0.01 })
    .on('change', apply);
  haze
    .addBinding(params, 'warmth', { min: 0, max: 1, step: 0.01 })
    .on('change', apply);
  haze
    .addBinding(params, 'bandStrength', { min: 0, max: 1, step: 0.01 })
    .on('change', apply);
  haze
    .addBinding(params, 'bandLow', { min: -50, max: 300, step: 5 })
    .on('change', apply);
  haze
    .addBinding(params, 'bandHigh', { min: 0, max: 600, step: 5 })
    .on('change', apply);
  haze
    .addBinding(params, 'strength', { min: 0, max: 1, step: 0.01 })
    .on('change', apply);
  haze
    .addBinding(params, 'near', { min: 0, max: 1500, step: 20 })
    .on('change', apply);
  haze
    .addBinding(params, 'far', { min: 500, max: 3000, step: 20 })
    .on('change', apply);

  const resetMaterial = addMaterialBinding(folder, mountains.group);

  folder.addButton({ title: 'Reset' }).on('click', () => {
    mountains.resetParams();
    resetMaterial();
    folder.refresh();
  });
}
