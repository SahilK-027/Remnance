import * as THREE from 'three';
import type { FolderApi } from 'tweakpane';
import type { Traveller } from '../../../../Types/debug';
import type { YutaTestVisit } from '../../../../Types/yuta';
import type YutaCamp from '../../../World/YutaCamp/YutaCamp';
import { addMaterialBinding } from '../materialBinding';

const GO_TO_DISTANCE = 13; // far enough to watch him rise

const VISITS: readonly {
  readonly title: string;
  readonly id: YutaTestVisit;
}[] = [
  { title: 'Visit 1: first meeting', id: 'first' },
  { title: 'Visit 2+: she has not agreed', id: 'undecided' },
  { title: 'Visit 2+: too few honeycombs', id: 'short' },
  { title: 'Visit 2+: enough honeycombs', id: 'enough' },
  { title: 'Last day: before he leaves', id: 'lastDay' },
  { title: 'He leaves now', id: 'leave' },
];

export function addYutaPanel(
  parent: FolderApi,
  camp: YutaCamp,
  player: Traveller,
  visit: (id: YutaTestVisit) => void,
): void {
  const folder = parent.addFolder({ title: 'Yuta', expanded: false });

  folder.addButton({ title: 'Go to camp' }).on('click', () => {
    const { x, y, z, yaw } = camp.yuta;
    player.teleport(
      new THREE.Vector3(
        x + Math.sin(yaw) * GO_TO_DISTANCE,
        y + 1,
        z + Math.cos(yaw) * GO_TO_DISTANCE,
      ),
      yaw + Math.PI,
    );
  });

  const visits = folder.addFolder({
    title: 'Visits, press again for the next',
  });
  for (const { title, id } of VISITS)
    visits.addButton({ title }).on('click', () => {
      visit(id);
    });

  const resetMaterial = addMaterialBinding(folder, camp.group);
  folder.addButton({ title: 'Reset' }).on('click', () => {
    resetMaterial();
    folder.refresh();
  });
}
