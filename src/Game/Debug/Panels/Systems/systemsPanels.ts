import type { FolderApi } from 'tweakpane';
import type Player from '../../../Entities/Player/Player';
import type Archery from '../../../Systems/Archery/Archery';
import type Boat from '../../../Systems/Boat/Boat';
import { addArcheryPanel } from './archeryPanel';
import { addBoatPanel } from './boatPanel';

export function addSystemsPanels(
  pane: FolderApi,
  player: Player,
  archery: Archery,
  boat: Boat,
): void {
  const folder = pane.addFolder({ title: 'Systems', expanded: false });

  addArcheryPanel(folder, archery);
  addBoatPanel(folder, boat, player);
}
