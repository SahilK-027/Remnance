import type { FolderApi } from 'tweakpane';
import type { PlayerDebugTargets } from '../../../../Types/debug';
import { addBeachCrittersPanel } from './beachCrittersPanel';
import { addBeesPanel } from './beesPanel';
import { addKoiPanel } from './koiPanel';
import { addPlayerPanel } from './playerPanel';
import { addRabbitsPanel } from './rabbitsPanel';

export function addEntitiesPanels(
  pane: FolderApi,
  { player, bees, koi, rabbits, beachCritters }: PlayerDebugTargets,
): void {
  const folder = pane.addFolder({ title: 'Entities', expanded: false });

  addPlayerPanel(folder, player);
  addBeesPanel(folder, bees);
  addKoiPanel(folder, koi);
  addRabbitsPanel(folder, rabbits);
  addBeachCrittersPanel(folder, beachCritters);
}
