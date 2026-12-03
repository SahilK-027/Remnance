import * as THREE from 'three';
import type { FolderApi } from 'tweakpane';
import type { Traveller } from '../../../../Types/debug';
import type Bats from '../../../Entities/Bats/Bats';
import { addMaterialBinding } from '../materialBinding';

const GO_TO_DISTANCE = 40; // m from the roost, outside the night aggro radius

export function addBatsPanel(
  parent: FolderApi,
  bats: Bats,
  player: Traveller,
): void {
  const spot = new THREE.Vector3();
  const folder = parent.addFolder({ title: 'Bats', expanded: false });
  const format = (value: number): string => value.toFixed(0);
  const stats = [
    ['roostCount', 'roosts'],
    ['batCount', 'bats'],
    ['activeSwarms', 'active swarms'],
    ['attackingSwarms', 'attacking'],
    ['aliveBats', 'alive'],
  ] as const;
  for (const [key, label] of stats) {
    folder.addBinding(bats, key, { label, readonly: true, format });
  }

  folder.addButton({ title: 'Go to nearest roost' }).on('click', () => {
    if (bats.standOffNearest(player.position, GO_TO_DISTANCE, spot)) {
      player.teleport(spot);
    }
  });

  folder.addButton({ title: 'Respawn all' }).on('click', () => {
    bats.respawnAll();
  });

  const resetMaterial = addMaterialBinding(folder, bats.bodies, 'bats');

  folder.addButton({ title: 'Reset' }).on('click', () => {
    resetMaterial();
    folder.refresh();
  });
}
