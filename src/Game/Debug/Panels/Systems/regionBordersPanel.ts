import type { FolderApi } from 'tweakpane';
import type RegionBorders from '../../../World/Regions/RegionBorders';
import { addMaterialBinding } from '../materialBinding';

export function addRegionBordersPanel(
  parent: FolderApi,
  borders: RegionBorders,
): void {
  const folder = parent.addFolder({ title: 'Region borders', expanded: false });
  const { fences, wall } = borders;
  const format = (value: number): string => value.toFixed(0);
  const applyFences = (): void => {
    fences.applyParams();
  };
  const applyWall = (): void => {
    wall.applyParams();
  };

  const fenceFolder = folder.addFolder({ title: 'Fences', expanded: false });
  fenceFolder
    .addBinding(fences.params, 'activeRadius', { min: 30, max: 400, step: 10 })
    .on('change', applyFences);
  fenceFolder.addBinding(fences, 'totalCount', { readonly: true, format });
  fenceFolder.addBinding(fences, 'activeCount', { readonly: true, format });
  const resetMaterial = addMaterialBinding(fenceFolder, fences.group);

  const wallFolder = folder.addFolder({ title: 'Light wall', expanded: false });
  wallFolder
    .addBinding(wall.params, 'fadeNear', { min: 0, max: 30, step: 0.5 })
    .on('change', applyWall);
  wallFolder
    .addBinding(wall.params, 'fadeFar', { min: 5, max: 120, step: 1 })
    .on('change', applyWall);
  wallFolder
    .addBinding(wall.params, 'gridScale', { min: 0.2, max: 3, step: 0.05 })
    .on('change', applyWall);
  wallFolder
    .addBinding(wall.params, 'scrollSpeed', { min: 0, max: 3, step: 0.05 })
    .on('change', applyWall);
  wallFolder
    .addBinding(wall.params, 'revealAll', { label: 'reveal all' })
    .on('change', applyWall);
  wallFolder.addBinding(wall, 'drawnSegments', {
    label: 'drawn segments',
    readonly: true,
    format,
  });
  wallFolder.addBinding(borders, 'colliderCount', {
    label: 'colliders',
    readonly: true,
    format,
  });

  folder.addButton({ title: 'Reset' }).on('click', () => {
    fences.resetParams();
    wall.resetParams();
    resetMaterial();
    folder.refresh();
  });
}
