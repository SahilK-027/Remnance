import type { FolderApi } from 'tweakpane';
import type Terrain from '../../../World/Terrain/Terrain';
import { addMaterialBinding } from '../materialBinding';

export function addTerrainPanel(parent: FolderApi, terrain: Terrain): void {
  const folder = parent.addFolder({ title: 'Terrain', expanded: false });
  const state = { lodTint: false };

  folder.addBinding(state, 'lodTint').on('change', ({ value }) => {
    terrain.setDebugTint(value);
  });

  const resetMaterial = addMaterialBinding(folder, terrain.group);

  folder.addButton({ title: 'Reset' }).on('click', () => {
    state.lodTint = false;
    terrain.setDebugTint(false);
    resetMaterial();
    folder.refresh();
  });
}
