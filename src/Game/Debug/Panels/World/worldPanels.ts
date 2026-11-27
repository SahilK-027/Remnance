import type { FolderApi } from 'tweakpane';
import type World from '../../../World/World';
import { addLightingPanel } from './lightingPanel';
import { addRocksPanel } from './rocksPanel';
import { addTerrainPanel } from './terrainPanel';

export function addWorldPanels(pane: FolderApi, world: World): void {
  const folder = pane.addFolder({ title: 'World', expanded: false });

  addLightingPanel(folder, world.lighting);
  addTerrainPanel(folder, world);
  addRocksPanel(folder, world);
}
