import * as THREE from 'three';
import type { FolderApi } from 'tweakpane';
import type { Traveller } from '../../../../Types/debug';
import type Ducks from '../../../Entities/Ducks/Ducks';
import { addMaterialBinding } from '../materialBinding';

const GO_TO_DISTANCE = 14;

export function addDucksPanel(
  parent: FolderApi,
  ducks: Ducks,
  player: Traveller,
): void {
  const spot = new THREE.Vector3();
  const folder = parent.addFolder({ title: 'Ducks', expanded: false });
  const format = (value: number): string => value.toFixed(0);
  const stats = [
    ['duckCount', 'ducks'],
    ['flockCount', 'groups'],
    ['shownDucks', 'shown'],
  ] as const;
  for (const [key, label] of stats)
    folder.addBinding(ducks, key, { label, readonly: true, format });
  folder.addBinding(ducks, 'fearRadius', {
    label: 'alert radius',
    readonly: true,
    format: (value: number): string => value.toFixed(1),
  });

  folder.addButton({ title: 'Go to nearest group' }).on('click', () => {
    if (ducks.standOffNearest(player.position, GO_TO_DISTANCE, spot))
      player.teleport(spot, ducks.yawToNearest(spot));
  });
  folder.addButton({ title: 'Go to next group' }).on('click', () => {
    if (ducks.standOffNext(GO_TO_DISTANCE, spot))
      player.teleport(spot, ducks.yawToNearest(spot));
  });
  folder.addButton({ title: 'Scare nearest group' }).on('click', () => {
    ducks.scareNearest(player.position);
  });

  const resetMaterial = addMaterialBinding(folder, ducks.bodies, 'ducks');

  folder.addButton({ title: 'Reset' }).on('click', () => {
    resetMaterial();
  });
}
