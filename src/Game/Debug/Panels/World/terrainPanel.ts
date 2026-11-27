import type { FolderApi } from 'tweakpane';
import type World from '../../../World/World';

export function addTerrainPanel(parent: FolderApi, world: World): void {
  const folder = parent.addFolder({ title: 'Terrain', expanded: false });
  const state = { lodTint: false };

  folder.addBinding(state, 'lodTint').on('change', ({ value }) => {
    world.terrain?.setDebugTint(value);
  });
}
