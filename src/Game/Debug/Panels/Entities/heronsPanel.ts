import * as THREE from 'three';
import type { FolderApi } from 'tweakpane';
import type { Traveller } from '../../../../Types/debug';
import type Herons from '../../../Entities/Herons/Herons';
import { addMaterialBinding } from '../materialBinding';

const GO_TO_DISTANCE = 26; // m from the flock, past its walking alert distance

export function addHeronsPanel(
  parent: FolderApi,
  herons: Herons,
  player: Traveller,
): void {
  const spot = new THREE.Vector3();
  const folder = parent.addFolder({ title: 'Herons', expanded: false });
  const format = (value: number): string => value.toFixed(0);
  const stats = [
    ['heronCount', 'herons'],
    ['flockCount', 'flocks'],
    ['siteCount', 'sites'],
    ['shownHerons', 'shown'],
  ] as const;
  for (const [key, label] of stats) {
    folder.addBinding(herons, key, { label, readonly: true, format });
  }
  folder.addBinding(herons, 'fearRadius', {
    label: 'alert radius',
    readonly: true,
    format: (value: number): string => value.toFixed(1),
  });

  folder.addButton({ title: 'Go to nearest flock' }).on('click', () => {
    if (herons.standOffNearest(player.position, GO_TO_DISTANCE, spot)) {
      player.teleport(spot);
    }
  });

  const resetMaterial = addMaterialBinding(folder, herons.bodies, 'herons');

  folder.addButton({ title: 'Reset' }).on('click', () => {
    resetMaterial();
  });
}
