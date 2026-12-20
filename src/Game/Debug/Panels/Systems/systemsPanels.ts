import type { FolderApi } from 'tweakpane';
import type { PlayerDebugTargets } from '../../../../Types/debug';
import { addArcheryPanel } from './archeryPanel';
import { addBoatPanel } from './boatPanel';
import { addDiscoveryPanel } from './discoveryPanel';
import { addGliderPanel } from './gliderPanel';
import { addLoadoutPanel } from './loadoutPanel';
import { addRegionBordersPanel } from './regionBordersPanel';
import { addRegionUnlockPanel } from './regionUnlockPanel';
import { addShrineTrialPanel } from './shrineTrialPanel';
import { addSpringPadsPanel } from './springPadsPanel';

export function addSystemsPanels(
  pane: FolderApi,
  {
    player,
    archery,
    boat,
    glider,
    springPads,
    loadout,
    regionUnlock,
    borders,
    shrineHall,
    chests,
    lessons,
    showCard,
    travel,
    playEnding,
    shrineKeys,
  }: PlayerDebugTargets,
): void {
  const folder = pane.addFolder({ title: 'Systems', expanded: false });

  addArcheryPanel(folder, archery, loadout);
  addBoatPanel(folder, boat, player);
  addGliderPanel(folder, glider);
  addSpringPadsPanel(folder, springPads);
  addLoadoutPanel(folder, loadout);
  addRegionUnlockPanel(folder, regionUnlock, playEnding);
  addRegionBordersPanel(folder, borders);
  addShrineTrialPanel(folder, shrineHall);
  addDiscoveryPanel(folder, {
    player,
    loadout,
    chests,
    lessons,
    showCard,
    travel,
    shrineKeys,
  });
}
