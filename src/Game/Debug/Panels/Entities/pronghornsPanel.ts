import * as THREE from 'three';
import type { FolderApi } from 'tweakpane';
import type { Traveller } from '../../../../Types/debug';
import type Pronghorns from '../../../Entities/Pronghorns/Pronghorns';
import { addMaterialBinding } from '../materialBinding';

const GO_TO_DISTANCE = 45; // m from the nearest pronghorn, past its walking fear distance

export function addPronghornsPanel(
  parent: FolderApi,
  pronghorns: Pronghorns,
  player: Traveller,
): void {
  const spot = new THREE.Vector3();
  const folder = parent.addFolder({ title: 'Pronghorns', expanded: false });
  const format = (value: number): string => value.toFixed(0);
  const stats = [
    ['animalCount', 'pronghorns'],
    ['herdCount', 'herds'],
    ['activeHerds', 'active herds'],
    ['shownAnimals', 'shown'],
    ['aliveAnimals', 'alive'],
  ] as const;
  for (const [key, label] of stats) {
    folder.addBinding(pronghorns, key, { label, readonly: true, format });
  }
  folder.addBinding(pronghorns, 'fearRadius', {
    label: 'fear radius',
    readonly: true,
    format: (value: number): string => value.toFixed(1),
  });

  folder.addButton({ title: 'Go to nearest herd' }).on('click', () => {
    if (pronghorns.standOffNearest(player.position, GO_TO_DISTANCE, spot)) {
      player.teleport(spot);
    }
  });

  folder.addButton({ title: 'Respawn all' }).on('click', () => {
    pronghorns.respawnAll();
  });

  const resetMaterial = addMaterialBinding(
    folder,
    pronghorns.bodies,
    'pronghorns',
  );

  folder.addButton({ title: 'Reset' }).on('click', () => {
    resetMaterial();
    folder.refresh();
  });
}
