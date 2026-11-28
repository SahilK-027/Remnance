import type { FolderApi } from 'tweakpane';
import type Terrain from '../../../World/Terrain/Terrain';

export function addTerrainPanel(parent: FolderApi, terrain: Terrain): void {
  const folder = parent.addFolder({ title: 'Terrain', expanded: false });
  const state = { lodTint: false };

  folder.addBinding(state, 'lodTint').on('change', ({ value }) => {
    terrain.setDebugTint(value);
  });

  folder.addButton({ title: 'Reset' }).on('click', () => {
    state.lodTint = false;
    folder.refresh();
  });
}
