import type { FolderApi } from 'tweakpane';
import type World from '../../../World/World';
import { addLightingPanel } from './lightingPanel';
import { addRocksPanel } from './rocksPanel';
import { addTerrainPanel } from './terrainPanel';

export function addWorldPanels(pane: FolderApi, world: World): void {
  const folder = pane.addFolder({ title: 'World', expanded: false });
  const addLoadedPanels = (): void => {
    if (world.terrain) addTerrainPanel(folder, world.terrain);
    if (world.rocks) addRocksPanel(folder, world.rocks);
  };

  addLightingPanel(folder, world.lighting);
  if (world.rocks) addLoadedPanels();
  else world.events.on('loaded', addLoadedPanels);
}
