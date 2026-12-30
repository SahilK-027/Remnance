import type { FolderApi } from 'tweakpane';
import { VILLAGES } from '../../../../Config/villages';
import type Villages from '../../../World/Villages/Villages';
import { addMaterialBinding } from '../materialBinding';

export function addVillagesPanel(parent: FolderApi, villages: Villages): void {
  const folder = parent.addFolder({ title: 'Villages', expanded: false });
  const view = { showColliders: false };
  folder.addBinding(villages.group, 'visible');
  folder.addBinding(view, 'showColliders').on('change', ({ value }) => {
    villages.showColliders(value);
  });
  if (villages.isFurnished) addMaterialBinding(folder, villages.group);
  folder.addButton({ title: 'Push the broken windmill' }).on('click', () => {
    villages.pushMill();
  });
  folder.addButton({ title: 'Mend everything burnt' }).on('click', () => {
    villages.mend();
  });
  VILLAGES.sites.forEach(({ name }, index) => {
    folder.addButton({ title: `Go to ${name}` }).on('click', () => {
      villages.visit(index);
    });
  });
}
