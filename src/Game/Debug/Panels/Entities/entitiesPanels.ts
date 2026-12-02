import type { FolderApi } from 'tweakpane';
import type { PlayerDebugTargets } from '../../../../Types/debug';
import { addBeesPanel } from './beesPanel';
import { addKoiPanel } from './koiPanel';
import { addPlayerPanel } from './playerPanel';

export function addEntitiesPanels(
  pane: FolderApi,
  { player, bees, koi }: PlayerDebugTargets,
): void {
  const folder = pane.addFolder({ title: 'Entities', expanded: false });

  addPlayerPanel(folder, player);
  addBeesPanel(folder, bees);
  addKoiPanel(folder, koi);
}
