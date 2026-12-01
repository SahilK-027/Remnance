import type { FolderApi } from 'tweakpane';
import type Archery from '../../../Systems/Archery/Archery';
import { addArcheryPanel } from './archeryPanel';

export function addSystemsPanels(pane: FolderApi, archery: Archery): void {
  const folder = pane.addFolder({ title: 'Systems', expanded: false });

  addArcheryPanel(folder, archery);
}
