import type { FolderApi } from 'tweakpane';
import type Shrines from '../../../World/Shrines/Shrines';
import { addMaterialBinding } from '../materialBinding';

export function addShrinesPanel(parent: FolderApi, shrines: Shrines): void {
  const folder = parent.addFolder({ title: 'Shrines', expanded: false });
  folder.addBinding(shrines, 'count', {
    readonly: true,
    format: (value: number) => value.toFixed(0),
  });
  const resetMaterial = addMaterialBinding(folder, shrines.group);
  folder.addButton({ title: 'Reset' }).on('click', () => {
    resetMaterial();
    folder.refresh();
  });
}
