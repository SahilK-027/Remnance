import type { FolderApi } from 'tweakpane';
import type World from '../../../World/World';
import { addBonesPanel } from './bonesPanel';
import { addBushesPanel } from './bushesPanel';
import { addButterfliesPanel } from './butterfliesPanel';
import { addFirefliesPanel } from './firefliesPanel';
import { addFloatingRocksPanel } from './floatingRocksPanel';
import { addFlowersPanel } from './flowersPanel';
import { addFogPanel } from './fogPanel';
import { addGrassPanel } from './grassPanel';
import { addGroundCoverPanel } from './groundCoverPanel';
import { addLightingPanel } from './lightingPanel';
import { addLiliesPanel } from './liliesPanel';
import { addMountainsPanel } from './mountainsPanel';
import { addRocksPanel } from './rocksPanel';
import { addSeasonsPanel } from './seasonsPanel';
import { addShallowsPanel } from './shallowsPanel';
import { addShrinesPanel } from './shrinesPanel';
import { addSkyPanel } from './skyPanel';
import { addSpiresPanel } from './spiresPanel';
import { addTerrainPanel } from './terrainPanel';
import { addTrailsPanel } from './trailsPanel';
import { addTreesPanel } from './treesPanel';
import { addVillagesPanel } from './villagesPanel';
import { addWaterPanel } from './waterPanel';
import { addWeatherPanel } from './weatherPanel';
import { addWindLinesPanel } from './windLinesPanel';
import { addWindPanel } from './windPanel';

export function addWorldPanels(pane: FolderApi, world: World): void {
  const folder = pane.addFolder({ title: 'World', expanded: false });
  const addLoadedPanels = (): void => {
    if (world.sky) addSkyPanel(folder, world.sky, world.dayNight);
    if (world.terrain && world.terrainMaterial) {
      addTerrainPanel(folder, world.terrain, world.terrainMaterial);
    }
    if (world.water) addWaterPanel(folder, world.water);
    if (world.rocks) addRocksPanel(folder, world.rocks);
    if (world.bones) addBonesPanel(folder, world.bones);
    if (world.spires) addSpiresPanel(folder, world.spires);
    if (world.floatingRocks) {
      addFloatingRocksPanel(folder, world.floatingRocks);
    }
    if (world.villages) addVillagesPanel(folder, world.villages);
    if (world.shrines) addShrinesPanel(folder, world.shrines);
    if (world.mountains) addMountainsPanel(folder, world.mountains);
    if (world.bushes) addBushesPanel(folder, world.bushes);
    if (world.flowers) addFlowersPanel(folder, world.flowers);
    if (world.butterflies) addButterfliesPanel(folder, world.butterflies);
    if (world.fireflies) addFirefliesPanel(folder, world.fireflies);
    if (world.lilies) addLiliesPanel(folder, world.lilies);
    if (world.shallows) addShallowsPanel(folder, world.shallows);
    if (world.trees) addTreesPanel(folder, world.trees);
    if (world.grass) addGrassPanel(folder, world.grass);
    if (world.groundCover) addGroundCoverPanel(folder, world.groundCover);
    if (world.windLines) addWindLinesPanel(folder, world.windLines);
    if (world.weather) addWeatherPanel(folder, world, world.weather);
    if (world.sandPrints && world.snowCover) {
      addTrailsPanel(folder, world.sandPrints, world.snowCover);
    }
  };

  addLightingPanel(folder, world.lighting);
  addFogPanel(folder, world.fog, world.dayNight);
  addWindPanel(folder, world.wind);
  addSeasonsPanel(folder, world);
  if (world.rocks) addLoadedPanels();
  else world.events.on('loaded', addLoadedPanels);
}
