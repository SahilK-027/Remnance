import type * as THREE from 'three';
import type { FolderApi } from 'tweakpane';
import type Boat from '../../../Systems/Boat/Boat';
import { addMaterialBinding } from '../materialBinding';

export function addBoatPanel(
  parent: FolderApi,
  boat: Boat,
  storyMap: THREE.Object3D | null,
  jumpToBoatScene: () => void,
): void {
  const folder = parent.addFolder({ title: 'Boat', expanded: false });
  const { params } = boat;

  if (storyMap)
    folder.addButton({ title: 'Play boat scene' }).on('click', jumpToBoatScene);

  folder.addBinding(boat, 'isRiding', { label: 'riding', readonly: true });
  folder.addBinding(boat, 'speed', {
    readonly: true,
    format: (value: number): string => `${value.toFixed(2)} m/s`,
  });
  folder.addBinding(params, 'acceleration', { min: 0.5, max: 15, step: 0.1 });
  folder.addBinding(params, 'maxSpeed', { min: 1, max: 20, step: 0.5 });
  folder.addBinding(params, 'turnRate', { min: 0.2, max: 4, step: 0.05 });
  const resetMaterial = addMaterialBinding(folder, boat.hull, 'boat');

  const resetMap = storyMap && addMaterialBinding(folder, storyMap, 'map');

  folder.addButton({ title: 'Reset' }).on('click', () => {
    boat.resetParams();
    resetMaterial();
    resetMap?.();
    folder.refresh();
  });
}
