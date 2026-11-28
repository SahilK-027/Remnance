import type { FolderApi } from 'tweakpane';
import { FLOWERS } from '../../../../Config/flowers';
import type Flowers from '../../../World/Flowers/Flowers';
import { addMaterialBinding } from '../materialBinding';

export function addFlowersPanel(parent: FolderApi, flowers: Flowers): void {
  const folder = parent.addFolder({ title: 'Flowers', expanded: false });
  const { params } = flowers;
  const format = (value: number): string => value.toFixed(0);
  const apply = (): void => {
    flowers.applyParams();
  };

  folder
    .addBinding(params, 'activeRadius', { min: 20, max: 200, step: 5 })
    .on('change', apply);
  folder.addBinding(flowers, 'clusterCount', { readonly: true, format });
  folder.addBinding(flowers, 'loadedClusterCount', { readonly: true, format });
  folder.addBinding(flowers, 'totalCount', { readonly: true, format });
  folder.addBinding(flowers, 'drawnCount', { readonly: true, format });

  const wind = folder.addFolder({ title: 'Wind', expanded: false });
  wind.addBinding(params, 'windSpeed', { min: 0, max: 30, step: 0.5 });
  FLOWERS.types.forEach((type, index) => {
    wind
      .addBinding(params.windStrengthMults, index, {
        label: type.model.replace('Model', ''),
        min: 0,
        max: 6,
        step: 0.1,
      })
      .on('change', apply);
  });

  const resetMaterial = addMaterialBinding(folder, flowers.group);

  folder.addButton({ title: 'Reset' }).on('click', () => {
    flowers.resetParams();
    resetMaterial();
    folder.refresh();
  });
}
