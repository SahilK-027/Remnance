import * as THREE from 'three';
import { REGIONS } from '../../Config/regions';
import { SHRINE_HALLS, SHRINES } from '../../Config/shrines';
import type { ShrineHallName } from '../../Types/shrines';
import type Player from '../Entities/Player/Player';
import type Save from '../Save/Save';
import { isHallName } from '../World/Shrines/isHallName';
import type HeightField from '../World/Terrain/HeightField';

export function shrineFromUrl(): ShrineHallName | null {
  const name = new URLSearchParams(window.location.search).get('shrine');
  return name && isHallName(name) ? name : null;
}

export function openShrineTest(name: ShrineHallName): void {
  const url = new URL(window.location.href);
  url.searchParams.set('shrine', name);
  window.location.assign(url);
}

export function setTestProgress(save: Save, name: ShrineHallName): void {
  const { seed, order } = REGIONS.unlock;
  const region = SHRINE_HALLS[name].region;
  save.set('regions', {
    seed,
    sequence: [...order],
    unlockedCount: order.findIndex((id) => id === region) + 1,
    finished: false,
  });
  save.set('settings', { endingSeen: false });
}

export function standByShrine(
  player: Player,
  name: ShrineHallName,
  positions: Float32Array,
  heightField: HeightField,
): void {
  const region = SHRINE_HALLS[name].region;
  const x = positions[region * 2] ?? 0;
  const z = positions[region * 2 + 1] ?? 0;
  const front = Math.atan2(-x, -z);
  const spot = new THREE.Vector3(
    x + Math.sin(front) * SHRINES.keepOut,
    0,
    z + Math.cos(front) * SHRINES.keepOut,
  );
  spot.y = heightField.getHeight(spot.x, spot.z);
  player.teleport(spot, front + Math.PI);
}
