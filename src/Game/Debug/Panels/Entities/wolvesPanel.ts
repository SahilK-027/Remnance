import * as THREE from 'three';
import type { FolderApi } from 'tweakpane';
import type { Traveller } from '../../../../Types/debug';
import type WildWolves from '../../../Entities/Wolves/WildWolves';
import { addMaterialBinding } from '../materialBinding';

const GO_TO_DISTANCE = 55; // m from the nearest wolf, past its sense radius

export function addWolvesPanel(
  parent: FolderApi,
  wolves: WildWolves,
  player: Traveller,
): void {
  const spot = new THREE.Vector3();
  const folder = parent.addFolder({ title: 'Wolves', expanded: false });
  const format = (value: number): string => value.toFixed(0);
  const stats = [
    ['wolfCount', 'wolves'],
    ['packCount', 'packs'],
    ['shownWolves', 'shown'],
    ['huntingWolves', 'hunting'],
  ] as const;
  for (const [key, label] of stats) {
    folder.addBinding(wolves, key, { label, readonly: true, format });
  }
  folder.addBinding(wolves, 'arePacksOut', { label: 'packs out' });

  folder.addButton({ title: 'Go to nearest pack' }).on('click', () => {
    if (wolves.standOffNearest(player.position, GO_TO_DISTANCE, spot)) {
      player.teleport(spot);
    }
  });

  folder.addButton({ title: 'List to console' }).on('click', () => {
    console.table(wolves.list());
  });

  const resetMaterial = addMaterialBinding(folder, wolves.bodies, 'wolves');

  folder.addButton({ title: 'Reset' }).on('click', () => {
    wolves.arePacksOut = false;
    resetMaterial();
    folder.refresh();
  });
}
