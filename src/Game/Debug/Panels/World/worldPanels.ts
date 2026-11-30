import type { FolderApi } from 'tweakpane';
import type World from '../../../World/World';
import { addBushesPanel } from './bushesPanel';
import { addFlowersPanel } from './flowersPanel';
import { addGrassPanel } from './grassPanel';
import { addGroundCoverPanel } from './groundCoverPanel';
import { addLightingPanel } from './lightingPanel';
import { addLiliesPanel } from './liliesPanel';
import { addRocksPanel } from './rocksPanel';
import { addTerrainPanel } from './terrainPanel';
import { addTreesPanel } from './treesPanel';

export function addWorldPanels(pane: FolderApi, world: World): void {
  const folder = pane.addFolder({ title: 'World', expanded: false });
  const addLoadedPanels = (): void => {
    if (world.terrain) addTerrainPanel(folder, world.terrain);
    if (world.rocks) addRocksPanel(folder, world.rocks);
    if (world.bushes) addBushesPanel(folder, world.bushes);
    if (world.flowers) addFlowersPanel(folder, world.flowers);
    if (world.lilies) addLiliesPanel(folder, world.lilies);
    if (world.trees) addTreesPanel(folder, world.trees);
    if (world.grass) addGrassPanel(folder, world.grass);
    if (world.groundCover) addGroundCoverPanel(folder, world.groundCover);
  };

  addLightingPanel(folder, world.lighting);
  if (world.rocks) addLoadedPanels();
  else world.events.on('loaded', addLoadedPanels);
}
