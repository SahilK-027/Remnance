import type { FolderApi } from 'tweakpane';
import type Input from '../../../Core/Input';
import type Time from '../../../Core/Time';
import { addInputPanel } from './inputPanel';
import { addTimePanel } from './timePanel';

export function addCorePanels(pane: FolderApi, time: Time, input: Input): void {
  const folder = pane.addFolder({ title: 'Core', expanded: false });

  addTimePanel(folder, time);
  addInputPanel(folder, input);
}
