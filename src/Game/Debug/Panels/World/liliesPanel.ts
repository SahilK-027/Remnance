import type { FolderApi } from 'tweakpane';
import type { LilyKindParams } from '../../../../Types/lilies';
import type Lilies from '../../../World/Lilies/Lilies';
import { addMaterialBinding } from '../materialBinding';

export function addLiliesPanel(parent: FolderApi, lilies: Lilies): void {
  const folder = parent.addFolder({ title: 'Lilies', expanded: false });
  const { params } = lilies;
  const format = (value: number): string => value.toFixed(0);
  const apply = (): void => {
    lilies.applyParams();
  };
  const addPush = (title: string, kind: LilyKindParams): void => {
    const push = folder.addFolder({ title, expanded: false });
    push
      .addBinding(kind, 'pushRadius', { min: 0, max: 5, step: 0.1 })
      .on('change', apply);
    push
      .addBinding(kind, 'maxPush', { min: 0, max: 4, step: 0.05 })
      .on('change', apply);
  };

  folder
    .addBinding(params, 'activeRadius', { min: 20, max: 200, step: 5 })
    .on('change', apply);
  folder.addBinding(lilies, 'clusterCount', { readonly: true, format });
  folder.addBinding(lilies, 'loadedClusterCount', { readonly: true, format });
  folder.addBinding(lilies, 'drawnPadCount', { readonly: true, format });
  folder.addBinding(lilies, 'drawnFlowerCount', { readonly: true, format });
  addPush('Pad push', params.pads);
  addPush('Flower push', params.flowers);

  const resetPads = addMaterialBinding(folder, lilies.padMesh, 'padMaterial');
  const resetFlowers = addMaterialBinding(
    folder,
    lilies.flowerMesh,
    'flowerMaterial',
  );

  folder.addButton({ title: 'Reset' }).on('click', () => {
    lilies.resetParams();
    resetPads();
    resetFlowers();
    folder.refresh();
  });
}
