import type { FolderApi } from 'tweakpane';
import { SCOPE } from '../../../../Config/scope';
import type Eagles from '../../../Entities/Eagle/Eagles';
import { addMaterialBinding } from '../materialBinding';

export function addEaglesPanel(parent: FolderApi, eagles: Eagles): void {
  const folder = parent.addFolder({ title: 'Eagles', expanded: false });
  for (const bird of eagles.birds) {
    folder.addBinding(bird, 'state', {
      label: SCOPE.subjects[bird.id].name,
      readonly: true,
    });
  }

  const resetMaterial = addMaterialBinding(folder, eagles.root, 'eagles');

  folder.addButton({ title: 'Reset' }).on('click', () => {
    resetMaterial();
    folder.refresh();
  });
}
