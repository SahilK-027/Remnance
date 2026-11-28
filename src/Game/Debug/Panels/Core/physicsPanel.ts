import type { FolderApi } from 'tweakpane';
import type Physics from '../../../Core/Physics/Physics';

export function addPhysicsPanel(parent: FolderApi, physics: Physics): void {
  const folder = parent.addFolder({ title: 'Physics', expanded: false });
  const view = { showTerrainPatch: false };
  const format = (value: number): string => value.toFixed(0);

  folder.addBinding(view, 'showTerrainPatch').on('change', ({ value }) => {
    physics.showTerrainPatches(value);
  });
  folder.addBinding(physics, 'colliderCount', { readonly: true, format });
  folder.addBinding(physics, 'bodyCount', { readonly: true, format });

  folder.addButton({ title: 'Reset' }).on('click', () => {
    view.showTerrainPatch = false;
    folder.refresh();
  });
}
