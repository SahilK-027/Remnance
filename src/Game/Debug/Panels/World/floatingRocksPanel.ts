import type { FolderApi } from 'tweakpane';
import { FLOATING_ROCKS } from '../../../../Config/floatingRocks';
import type FloatingRocks from '../../../World/FloatingRocks/FloatingRocks';
import { addMaterialBinding } from '../materialBinding';

export function addFloatingRocksPanel(
  parent: FolderApi,
  floatingRocks: FloatingRocks,
): void {
  const folder = parent.addFolder({ title: 'Floating rocks', expanded: false });
  folder.addBinding(floatingRocks.group, 'visible');
  folder.addButton({ title: 'start glider trial' }).on('click', () => {
    floatingRocks.visit(0);
  });
  addMaterialBinding(folder, floatingRocks.group);
  FLOATING_ROCKS.sites.forEach((site, index) => {
    folder
      .addButton({
        title: `rock ${String(index)} (shape ${String(site.shape)})`,
      })
      .on('click', () => {
        floatingRocks.visit(index);
      });
  });
}
