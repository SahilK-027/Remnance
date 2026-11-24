import type { FolderApi } from 'tweakpane';
import type Time from '../../../Core/Time';
import { addTimePanel } from './timePanel';

export function addCorePanels(pane: FolderApi, time: Time): void {
  const folder = pane.addFolder({ title: 'Core', expanded: false });

  addTimePanel(folder, time);
}
