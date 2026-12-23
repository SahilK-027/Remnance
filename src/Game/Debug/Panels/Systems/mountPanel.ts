import type { FolderApi } from 'tweakpane';
import type Mount from '../../../Systems/Mount/Mount';
import { addMaterialBinding } from '../materialBinding';

export function addMountPanel(parent: FolderApi, mount: Mount): void {
  const folder = parent.addFolder({ title: mount.name, expanded: false });

  folder.addBinding(mount, 'isOut', { label: 'equipped', readonly: true });
  folder.addBinding(mount, 'isRiding', { label: 'riding', readonly: true });
  folder.addBinding(mount, 'isSwimming', { label: 'swimming', readonly: true });
  folder.addBinding(mount, 'isDowned', { label: 'worn out', readonly: true });
  folder.addBinding(mount, 'speed', {
    readonly: true,
    format: (value: number): string => `${value.toFixed(2)} m/s`,
  });
  const resetMaterial = addMaterialBinding(folder, mount.group);

  folder.addButton({ title: 'Reset' }).on('click', () => {
    resetMaterial();
    folder.refresh();
  });
}
