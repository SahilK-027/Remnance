import * as THREE from 'three';
import type { FolderApi } from 'tweakpane';
import type { Traveller } from '../../../../Types/debug';
import type Koi from '../../../Entities/Koi/Koi';
import { addMaterialBinding } from '../materialBinding';

const GO_TO_DISTANCE = 10;

export function addKoiPanel(
  parent: FolderApi,
  koi: Koi,
  player: Traveller,
): void {
  const folder = parent.addFolder({ title: 'Koi', expanded: false });
  const spot = new THREE.Vector3();
  const { params } = koi;
  const format = (value: number): string => value.toFixed(0);

  folder.addBinding(koi, 'fishCount', {
    label: 'fish',
    readonly: true,
    format,
  });
  folder.addBinding(koi, 'schoolCount', {
    label: 'schools',
    readonly: true,
    format,
  });
  folder.addBinding(koi, 'activeSchools', {
    label: 'active schools',
    readonly: true,
    format,
  });
  folder.addBinding(koi, 'shownFish', {
    label: 'shown',
    readonly: true,
    format,
  });
  folder.addBinding(koi, 'aliveFish', {
    label: 'alive',
    readonly: true,
    format,
  });

  const swim = folder.addFolder({ title: 'Swim', expanded: false });
  swim.addBinding(params, 'swimSpeed', {
    label: 'speed',
    min: 0.1,
    max: 2,
    step: 0.05,
  });
  swim.addBinding(params, 'swimDepth', {
    label: 'depth',
    min: -5,
    max: -0.5,
    step: 0.1,
  });
  swim.addBinding(params, 'lookAhead', {
    label: 'look ahead',
    min: 1,
    max: 10,
    step: 0.5,
  });
  swim.addBinding(params, 'turnSpeed', {
    label: 'turn speed',
    min: 0.5,
    max: 5,
    step: 0.1,
  });
  swim.addBinding(params, 'minSwimDepth', {
    label: 'min depth',
    min: 0.1,
    max: 2,
    step: 0.1,
  });
  swim.addBinding(params, 'wanderRadius', {
    label: 'wander radius',
    min: 5,
    max: 200,
    step: 5,
  });
  swim.addBinding(params, 'wanderReturnBias', {
    label: 'return bias',
    min: 0.1,
    max: 1,
    step: 0.05,
  });
  swim.addBinding(params, 'activeRadius', {
    label: 'active radius',
    min: 20,
    max: 200,
    step: 5,
  });

  const fear = folder.addFolder({ title: 'Fear', expanded: false });
  fear.addBinding(params, 'fleeRadius', {
    label: 'flee radius',
    min: 1,
    max: 15,
    step: 0.5,
  });
  fear.addBinding(params, 'fearSpeed', {
    label: 'speed',
    min: 1,
    max: 10,
    step: 0.5,
  });
  fear.addBinding(params, 'fearRate', {
    label: 'rate',
    min: 1,
    max: 10,
    step: 0.5,
  });

  const tail = folder.addFolder({ title: 'Tail', expanded: false });
  const { value: swish } = koi.swish;
  tail.addBinding(swish, 'x', {
    label: 'waves',
    min: 0.3,
    max: 2,
    step: 0.05,
  });
  tail.addBinding(swish, 'y', {
    label: 'sway',
    min: 0,
    max: 0.3,
    step: 0.01,
  });
  tail.addBinding(swish, 'z', {
    label: 'fin lift',
    min: 0,
    max: 0.2,
    step: 0.01,
  });
  tail.addBinding(params, 'stride', { min: 0.3, max: 3, step: 0.1 });

  folder.addButton({ title: 'Leap now' }).on('click', () => {
    koi.leapNear(player.position);
  });

  folder.addButton({ title: 'Respawn all' }).on('click', () => {
    koi.respawnAll();
  });

  folder.addButton({ title: 'Go to nearest koi' }).on('click', () => {
    if (koi.standOffNearest(player.position, GO_TO_DISTANCE, spot)) {
      player.teleport(spot);
    }
  });

  const resetMaterial = addMaterialBinding(folder, koi.mesh, 'koi');

  folder.addButton({ title: 'Reset' }).on('click', () => {
    koi.resetParams();
    resetMaterial();
    folder.refresh();
  });
}
