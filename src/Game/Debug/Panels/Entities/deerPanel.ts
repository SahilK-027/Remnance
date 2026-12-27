import * as THREE from 'three';
import type { FolderApi } from 'tweakpane';
import type { Traveller } from '../../../../Types/debug';
import type DeerHerds from '../../../Entities/Deer/DeerHerds';
import { addMaterialBinding } from '../materialBinding';

const GO_TO_DISTANCE = 45;

export function addDeerPanel(
  parent: FolderApi,
  deer: DeerHerds,
  player: Traveller,
): void {
  const spot = new THREE.Vector3();
  const folder = parent.addFolder({ title: 'Deer', expanded: false });
  const format = (value: number): string => value.toFixed(0);
  const stats = [
    ['animalCount', 'deer'],
    ['herdCount', 'herds'],
    ['activeHerds', 'active herds'],
    ['shownAnimals', 'shown'],
    ['aliveAnimals', 'alive'],
  ] as const;
  for (const [key, label] of stats) {
    folder.addBinding(deer, key, { label, readonly: true, format });
  }
  folder.addBinding(deer, 'fearRadius', {
    label: 'fear radius',
    readonly: true,
    format: (value: number): string => value.toFixed(1),
  });

  folder.addButton({ title: 'Go to nearest herd' }).on('click', () => {
    if (deer.standOffNearest(player.position, GO_TO_DISTANCE, spot)) {
      player.teleport(spot);
    }
  });

  folder.addButton({ title: 'Respawn all' }).on('click', () => {
    deer.respawnAll();
  });

  const resetMaterial = addMaterialBinding(folder, deer.bodies, 'deer');

  folder.addButton({ title: 'Reset' }).on('click', () => {
    resetMaterial();
    folder.refresh();
  });
}
