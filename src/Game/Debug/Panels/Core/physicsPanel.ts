import type { FolderApi } from 'tweakpane';
import type Physics from '../../../Core/Physics/Physics';

const COLLIDER_TAGS = ['spires', 'trees'] as const; // systems that tag their colliders with Physics.tagCollider

export function addPhysicsPanel(parent: FolderApi, physics: Physics): void {
  const folder = parent.addFolder({ title: 'Physics', expanded: false });
  const view = { showTerrainPatch: false };
  const shown: Record<string, boolean> = {};
  const format = (value: number): string => value.toFixed(0);

  folder.addBinding(view, 'showTerrainPatch').on('change', ({ value }) => {
    physics.showTerrainPatches(value);
  });
  const colliders = folder.addFolder({ title: 'show colliders' });
  for (const tag of COLLIDER_TAGS) {
    shown[tag] = false;
    colliders.addBinding(shown, tag).on('change', ({ value }) => {
      physics.showColliders(tag, value);
    });
  }
  folder.addBinding(physics, 'colliderCount', { readonly: true, format });
  folder.addBinding(physics, 'bodyCount', { readonly: true, format });

  folder.addButton({ title: 'Reset' }).on('click', () => {
    view.showTerrainPatch = false;
    physics.showTerrainPatches(false);
    for (const tag of COLLIDER_TAGS) shown[tag] = false;
    physics.hideColliders();
    folder.refresh();
  });
}
