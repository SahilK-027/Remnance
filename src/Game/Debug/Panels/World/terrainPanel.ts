import type { Pane } from 'tweakpane';
import type World from '../../../World/World';

export function addTerrainPanel(pane: Pane, world: World): void {
  const folder = pane.addFolder({ title: 'Terrain', expanded: false });
  const state = { lodTint: false };

  folder.addBinding(state, 'lodTint').on('change', ({ value }) => {
    world.terrain?.setDebugTint(value);
  });
  folder.addButton({ title: 'Drop cube' }).on('click', () => {
    world.dropCube();
  });
}
