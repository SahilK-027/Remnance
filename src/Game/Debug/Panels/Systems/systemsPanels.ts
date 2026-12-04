import type { FolderApi } from 'tweakpane';
import type { PlayerDebugTargets } from '../../../../Types/debug';
import { addArcheryPanel } from './archeryPanel';
import { addBoatPanel } from './boatPanel';
import { addGliderPanel } from './gliderPanel';
import { addLoadoutPanel } from './loadoutPanel';
import { addSpringPadsPanel } from './springPadsPanel';

export function addSystemsPanels(
  pane: FolderApi,
  { player, archery, boat, glider, springPads, loadout }: PlayerDebugTargets,
): void {
  const folder = pane.addFolder({ title: 'Systems', expanded: false });

  addArcheryPanel(folder, archery);
  addBoatPanel(folder, boat, player);
  addGliderPanel(folder, glider);
  addSpringPadsPanel(folder, springPads);
  addLoadoutPanel(folder, loadout);
}
