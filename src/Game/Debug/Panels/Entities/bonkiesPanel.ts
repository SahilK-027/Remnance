import * as THREE from 'three';
import type { FolderApi } from 'tweakpane';
import { BONKIES } from '../../../../Config/bonkies';
import { CHESTS } from '../../../../Config/chests';
import type { Traveller } from '../../../../Types/debug';
import type Bonkies from '../../../Entities/Bonkies/Bonkies';
import { addMaterialBinding } from '../materialBinding';

const GO_TO_DISTANCE = 23;

export function addBonkiesPanel(
  parent: FolderApi,
  bonkies: Bonkies,
  player: Traveller,
): void {
  const folder = parent.addFolder({ title: 'Bonkies', expanded: false });
  const spot = new THREE.Vector3();
  BONKIES.nests.forEach(({ chest, rises: [rise] }, i) => {
    const home = CHESTS.spots.find(({ id }) => id === chest);
    if (!home || !rise) return;
    folder
      .addButton({ title: `Go to nest ${String(i + 1)}` })
      .on('click', () => {
        const yaw = Math.atan2(rise.x - home.x, rise.z - home.z);
        const x = home.x + Math.sin(yaw) * GO_TO_DISTANCE;
        const z = home.z + Math.cos(yaw) * GO_TO_DISTANCE;
        player.teleport(spot.set(x, bonkies.groundAt(x, z), z), yaw + Math.PI);
      });
  });
  folder.addButton({ title: 'Bring all back' }).on('click', () => {
    bonkies.bringBack();
  });
  const resetMaterial = addMaterialBinding(folder, bonkies.bodies, 'bonkies');
  const resetDebris = addMaterialBinding(folder, bonkies.debris, 'debris');
  folder.addButton({ title: 'Reset' }).on('click', () => {
    resetMaterial();
    resetDebris();
    folder.refresh();
  });
}
