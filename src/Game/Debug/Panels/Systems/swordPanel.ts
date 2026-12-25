import type * as THREE from 'three';
import type { FolderApi } from 'tweakpane';
import type Sword from '../../../Systems/Sword/Sword';
import { addMaterialBinding } from '../materialBinding';

export function addSwordPanel(
  parent: FolderApi,
  title: string,
  sword: Sword,
  roots: readonly THREE.Object3D[],
): void {
  const folder = parent.addFolder({ title, expanded: false });
  folder.addBinding(sword, 'isOut', { label: 'is out', readonly: true });
  const resetMaterial = addMaterialBinding(folder, roots);
  folder.addButton({ title: 'Reset' }).on('click', () => {
    resetMaterial();
    folder.refresh();
  });
}
