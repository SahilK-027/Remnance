import type { FolderApi } from 'tweakpane';
import type { PlayerDebugTargets } from '../../../../Types/debug';
import { addBatsPanel } from './batsPanel';
import { addBeachCrittersPanel } from './beachCrittersPanel';
import { addBeesPanel } from './beesPanel';
import { addBloodPanel } from './bloodPanel';
import { addKoiPanel } from './koiPanel';
import { addPlayerPanel } from './playerPanel';
import { addPronghornsPanel } from './pronghornsPanel';
import { addRabbitsPanel } from './rabbitsPanel';
import { addWolvesPanel } from './wolvesPanel';

export function addEntitiesPanels(
  pane: FolderApi,
  {
    player,
    bees,
    koi,
    rabbits,
    pronghorns,
    wolves,
    beachCritters,
    bats,
    blood,
  }: PlayerDebugTargets,
): void {
  const folder = pane.addFolder({ title: 'Entities', expanded: false });

  addPlayerPanel(folder, player);
  addBeesPanel(folder, bees);
  addKoiPanel(folder, koi);
  addRabbitsPanel(folder, rabbits, player);
  addPronghornsPanel(folder, pronghorns, player);
  addWolvesPanel(folder, wolves, player);
  addBeachCrittersPanel(folder, beachCritters, player);
  addBatsPanel(folder, bats, player);
  addBloodPanel(folder, blood, player);
}
