import type { FolderApi } from 'tweakpane';
import type { PlayerDebugTargets } from '../../../../Types/debug';
import { addBeachCrittersPanel } from './beachCrittersPanel';
import { addBeesPanel } from './beesPanel';
import { addBloodPanel } from './bloodPanel';
import { addKoiPanel } from './koiPanel';
import { addPlayerPanel } from './playerPanel';
import { addPronghornsPanel } from './pronghornsPanel';
import { addRabbitsPanel } from './rabbitsPanel';

export function addEntitiesPanels(
  pane: FolderApi,
  {
    player,
    bees,
    koi,
    rabbits,
    pronghorns,
    beachCritters,
    blood,
  }: PlayerDebugTargets,
): void {
  const folder = pane.addFolder({ title: 'Entities', expanded: false });

  addPlayerPanel(folder, player);
  addBeesPanel(folder, bees);
  addKoiPanel(folder, koi);
  addRabbitsPanel(folder, rabbits, player);
  addPronghornsPanel(folder, pronghorns, player);
  addBeachCrittersPanel(folder, beachCritters, player);
  addBloodPanel(folder, blood, player);
}
