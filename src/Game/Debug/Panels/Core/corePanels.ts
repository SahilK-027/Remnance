import type { FolderApi } from 'tweakpane';
import type { DebugTargets } from '../../../../Types/debug';
import { addAssetsPanel } from './assetsPanel';
import { addInputPanel } from './inputPanel';
import { addPausePanel } from './pausePanel';
import { addPointerPanel } from './pointerPanel';
import { addSavePanel } from './savePanel';
import { addTimePanel } from './timePanel';

export function addCorePanels(
  pane: FolderApi,
  { time, save, input, pointer, pause, assets }: DebugTargets,
): void {
  const folder = pane.addFolder({ title: 'Core', expanded: false });

  addTimePanel(folder, time);
  addInputPanel(folder, input);
  addPointerPanel(folder, pointer);
  addPausePanel(folder, pause);
  addAssetsPanel(folder, assets);
  addSavePanel(folder, save, pause);
}
