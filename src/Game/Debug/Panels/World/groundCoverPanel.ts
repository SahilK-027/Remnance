import type { FolderApi } from 'tweakpane';
import type { GroundCoverKindName } from '../../../../Types/groundCover';
import type GroundCover from '../../../World/GroundCover/GroundCover';
import { addMaterialBinding } from '../materialBinding';

export function addGroundCoverPanel(
  parent: FolderApi,
  groundCover: GroundCover,
): void {
  const folder = parent.addFolder({ title: 'Ground cover', expanded: false });
  const { params } = groundCover;
  const format = (value: number): string => value.toFixed(0);
  const apply = (): void => {
    groundCover.applyParams();
  };
  const color = { color: { type: 'float' } } as const;

  folder.addBinding(groundCover.group, 'visible');
  const resetMaterial = addMaterialBinding(folder, groundCover.group);
  folder.addBinding(groundCover, 'drawnCount', { readonly: true, format });
  folder
    .addBinding(params, 'fadeRadius', { min: 4, max: 26, step: 0.5 })
    .on('change', apply);
  folder
    .addBinding(params, 'pushRadius', { min: 0, max: 4, step: 0.1 })
    .on('change', apply);

  for (const name of Object.keys(params.kinds) as GroundCoverKindName[]) {
    const kind = params.kinds[name];
    const kindFolder = folder.addFolder({ title: name, expanded: false });
    kindFolder
      .addBinding(kind, 'show', { min: 0, max: 1, step: 0.01 })
      .on('change', apply);
    kindFolder
      .addBinding(kind, 'sway', { min: 0, max: 0.3, step: 0.005 })
      .on('change', apply);
    for (const key of Object.keys(
      kind.colors,
    ) as (keyof typeof kind.colors)[]) {
      kindFolder.addBinding(kind.colors, key, color).on('change', apply);
    }
  }

  folder.addButton({ title: 'Reset' }).on('click', () => {
    groundCover.resetParams();
    resetMaterial();
    groundCover.group.visible = true;
    folder.refresh();
  });
}
