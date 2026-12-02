import * as THREE from 'three';
import type { FolderApi } from 'tweakpane';
import { BLOOD } from '../../../../Config/blood';
import type Blood from '../../../Entities/Blood/Blood';
import type Player from '../../../Entities/Player/Player';
import { addMaterialBinding } from '../materialBinding';

export function addBloodPanel(
  parent: FolderApi,
  blood: Blood,
  player: Player,
): void {
  const folder = parent.addFolder({ title: 'Blood', expanded: false });
  const format = (value: number): string => value.toFixed(0);
  const direction = new THREE.Vector3(0, -0.3, 1).normalize();
  const point = new THREE.Vector3();

  folder.addBinding(blood.spray, 'count', {
    label: 'drops',
    readonly: true,
    format,
  });
  folder.addBinding(blood.pools, 'liveCount', {
    label: 'pools',
    readonly: true,
    format,
  });

  const flow = folder.addFolder({ title: 'Flow', expanded: false });
  const shape = blood.pools.flowShape;
  flow.addBinding(shape, 'x', { label: 'stretch', min: 0, max: 4, step: 0.05 });
  flow.addBinding(shape, 'y', {
    label: 'fingers',
    min: 0,
    max: 1.5,
    step: 0.05,
  });
  flow.addBinding(shape, 'z', { label: 'wobble', min: 0, max: 3, step: 0.05 });

  folder.addButton({ title: 'Spray at Inyo' }).on('click', () => {
    point.copy(player.position).y += 0.6;
    blood.spray.spawn(point, direction);
  });
  folder.addButton({ title: 'Pool at Inyo' }).on('click', () => {
    blood.pools.spawn({
      x: player.position.x,
      z: player.position.z,
      size: BLOOD.rabbit.size,
      growTime: BLOOD.rabbit.growTime,
    });
  });
  folder.addButton({ title: 'Clear' }).on('click', () => {
    blood.clear();
  });

  const resetSpray = addMaterialBinding(folder, blood.spray.mesh, 'spray');
  const resetPools = addMaterialBinding(
    folder,
    blood.pools.pools.map((pool) => pool.mesh),
    'pools',
  );

  folder.addButton({ title: 'Reset' }).on('click', () => {
    shape.set(BLOOD.flow.stretch, BLOOD.flow.fingers, BLOOD.flow.wobble);
    resetSpray();
    resetPools();
    folder.refresh();
  });
}
