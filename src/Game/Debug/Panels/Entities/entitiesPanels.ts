import type { FolderApi } from 'tweakpane';
import type Player from '../../../Entities/Player/Player';
import { addPlayerPanel } from './playerPanel';

export function addEntitiesPanels(pane: FolderApi, player: Player): void {
  const folder = pane.addFolder({ title: 'Entities', expanded: false });

  addPlayerPanel(folder, player);
}
