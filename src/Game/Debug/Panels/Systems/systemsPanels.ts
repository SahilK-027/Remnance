import type { FolderApi } from 'tweakpane';
import type { PlayerDebugTargets } from '../../../../Types/debug';
import { addArcheryPanel } from './archeryPanel';
import { addBoatPanel } from './boatPanel';
import { addDiscoveryPanel } from './discoveryPanel';
import { addGliderPanel } from './gliderPanel';
import { addHurdleTrialPanel } from './hurdleTrialPanel';
import { addLoadoutPanel } from './loadoutPanel';
import { addMountPanel } from './mountPanel';
import { addRegionBordersPanel } from './regionBordersPanel';
import { addRegionUnlockPanel } from './regionUnlockPanel';
import { addRingTrialPanel } from './ringTrialPanel';
import { addScopePanel } from './scopePanel';
import { addShrineTrialPanel } from './shrineTrialPanel';
import { addSpringPadsPanel } from './springPadsPanel';

export function addSystemsPanels(
  pane: FolderApi,
  {
    player,
    archery,
    boat,
    horse,
    bear,
    glider,
    springPads,
    ringTrial,
    hurdleTrial,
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
    toggleScope,
  }: PlayerDebugTargets,
): void {
  const folder = pane.addFolder({ title: 'Systems', expanded: false });

  addScopePanel(folder, loadout, toggleScope);
  addArcheryPanel(folder, archery, loadout);
  addBoatPanel(folder, boat, player);
  addMountPanel(folder, horse);
  addMountPanel(folder, bear);
  addGliderPanel(folder, glider);
  addSpringPadsPanel(folder, springPads);
  addRingTrialPanel(folder, ringTrial);
  addHurdleTrialPanel(folder, hurdleTrial);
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
