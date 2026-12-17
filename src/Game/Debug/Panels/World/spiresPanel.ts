import type { FolderApi } from 'tweakpane';
import { SPIRES } from '../../../../Config/spires';
import type Spires from '../../../World/Spires/Spires';
import { addMaterialBinding } from '../materialBinding';

export function addSpiresPanel(parent: FolderApi, spires: Spires): void {
  const folder = parent.addFolder({ title: 'Spires', expanded: false });
  folder.addBinding(spires.group, 'visible');
  addMaterialBinding(folder, spires.group);
  SPIRES.sites.forEach((site, index) => {
    folder.addButton({ title: `${site.id} foot` }).on('click', () => {
      spires.visitFoot(index);
    });
    folder.addButton({ title: `${site.id} top` }).on('click', () => {
      spires.visitTop(index);
    });
  });
}
