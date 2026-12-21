import type { FolderApi } from 'tweakpane';
import type HurdleTrial from '../../../Systems/HurdleTrial/HurdleTrial';
import { addMaterialBinding } from '../materialBinding';

export function addHurdleTrialPanel(
  parent: FolderApi,
  hurdleTrial: HurdleTrial,
): void {
  const folder = parent.addFolder({ title: 'Hurdle trial', expanded: false });
  folder.addButton({ title: 'go to the start' }).on('click', () => {
    hurdleTrial.visitStart();
  });
  folder.addButton({ title: 'win trial' }).on('click', () => {
    hurdleTrial.win();
  });
  folder.addBinding(hurdleTrial, 'isDone', { label: 'done', readonly: true });
  addMaterialBinding(folder, hurdleTrial.group);
}
