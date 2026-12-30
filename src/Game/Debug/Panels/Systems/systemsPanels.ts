import type { FolderApi } from 'tweakpane';
import type { PlayerDebugTargets } from '../../../../Types/debug';
import { addArcheryPanel } from './archeryPanel';
import { addBoatPanel } from './boatPanel';
import { addDiscoveryPanel } from './discoveryPanel';
import { addGliderPanel } from './gliderPanel';
import { addHurdleTrialPanel } from './hurdleTrialPanel';
import { addLoadoutPanel } from './loadoutPanel';
import { addMasksPanel } from './masksPanel';
import { addMountPanel } from './mountPanel';
import { addRegionBordersPanel } from './regionBordersPanel';
import { addRegionUnlockPanel } from './regionUnlockPanel';
import { addRingTrialPanel } from './ringTrialPanel';
import { addScopePanel } from './scopePanel';
import { addShrineTrialPanel } from './shrineTrialPanel';
import { addSpringPadsPanel } from './springPadsPanel';
import { addSwordPanel } from './swordPanel';

export function addSystemsPanels(
  pane: FolderApi,
  {
    player,
    archery,
    sword,
    stick,
    groundSticks,
    boat,
    storyMap,
    jumpToBoatScene,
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
    goToMask,
  }: PlayerDebugTargets,
): void {
  const folder = pane.addFolder({ title: 'Systems', expanded: false });

  addScopePanel(folder, loadout, toggleScope);
  addArcheryPanel(folder, archery, loadout);
  if (sword) addSwordPanel(folder, 'Sword', sword, sword.models);
  if (stick && groundSticks)
    addSwordPanel(folder, 'Stick', stick, [
      ...stick.models,
      groundSticks.group,
    ]);
  addBoatPanel(folder, boat, storyMap, jumpToBoatScene);
  addMountPanel(folder, horse);
  addMountPanel(folder, bear);
  addGliderPanel(folder, glider);
  addSpringPadsPanel(folder, springPads);
  addRingTrialPanel(folder, ringTrial);
  addHurdleTrialPanel(folder, hurdleTrial);
  addLoadoutPanel(folder, loadout);
  addMasksPanel(folder, loadout, goToMask);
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
