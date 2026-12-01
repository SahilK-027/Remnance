import type { FolderApi } from 'tweakpane';
import type { DebugTargets } from '../../../../Types/debug';
import { addAssetsPanel } from './assetsPanel';
import { addInputPanel } from './inputPanel';
import { addPausePanel } from './pausePanel';
import { addPhysicsPanel } from './physicsPanel';
import { addPointerPanel } from './pointerPanel';
import { addQualityPanel } from './qualityPanel';
import { addSavePanel } from './savePanel';

export function addCorePanels(
  pane: FolderApi,
  {
    save,
    quality,
    viewport,
    input,
    pointer,
    pause,
    assets,
    physics,
  }: DebugTargets,
): void {
  const folder = pane.addFolder({ title: 'Core', expanded: false });

  addQualityPanel(folder, quality, viewport);
  addInputPanel(folder, input);
  addPointerPanel(folder, pointer);
  addPausePanel(folder, pause);
  addPhysicsPanel(folder, physics);
  addAssetsPanel(folder, assets);
  addSavePanel(folder, save);
}
