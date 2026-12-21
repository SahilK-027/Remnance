import type { FolderApi } from 'tweakpane';
import type RingTrial from '../../../Systems/RingTrial/RingTrial';
import { addMaterialBinding } from '../materialBinding';

export function addRingTrialPanel(
  parent: FolderApi,
  ringTrial: RingTrial,
): void {
  const folder = parent.addFolder({ title: 'Ring trial', expanded: false });
  folder.addButton({ title: 'go to the start' }).on('click', () => {
    ringTrial.visitLaunch();
  });
  folder.addButton({ title: 'reset trial' }).on('click', () => {
    ringTrial.restart();
  });
  folder.addBinding(ringTrial, 'isDone', { label: 'done', readonly: true });
  addMaterialBinding(folder, ringTrial.group);
}
