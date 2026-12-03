import * as THREE from 'three';
import type { FolderApi } from 'tweakpane';
import type { Traveller } from '../../../../Types/debug';
import type Rabbits from '../../../Entities/Rabbits/Rabbits';
import { addMaterialBinding } from '../materialBinding';

const GO_TO_DISTANCE = 12; // m from the rabbit, past its walking fear distance

export function addRabbitsPanel(
  parent: FolderApi,
  rabbits: Rabbits,
  player: Traveller,
): void {
  const spot = new THREE.Vector3();
  const folder = parent.addFolder({ title: 'Rabbits', expanded: false });
  const format = (value: number): string => value.toFixed(0);
  const stats = [
    ['rabbitCount', 'rabbits'],
    ['groupCount', 'groups'],
    ['activeGroups', 'active groups'],
    ['shownRabbits', 'shown'],
    ['aliveRabbits', 'alive'],
  ] as const;
  for (const [key, label] of stats) {
    folder.addBinding(rabbits, key, { label, readonly: true, format });
  }
  folder.addBinding(rabbits, 'fearRadius', {
    label: 'fear radius',
    readonly: true,
    format: (value: number): string => value.toFixed(1),
  });

  folder.addButton({ title: 'Go to nearest rabbit' }).on('click', () => {
    if (rabbits.standOffNearest(player.position, GO_TO_DISTANCE, spot)) {
      player.teleport(spot);
    }
  });

  folder.addButton({ title: 'Respawn all' }).on('click', () => {
    rabbits.respawnAll();
  });

  const resetMaterial = addMaterialBinding(folder, rabbits.bodies, 'rabbits');

  folder.addButton({ title: 'Reset' }).on('click', () => {
    resetMaterial();
    folder.refresh();
  });
}
