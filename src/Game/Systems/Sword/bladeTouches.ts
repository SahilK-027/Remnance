import type * as THREE from 'three';
import type { SwordBlow } from '../../../Types/sword';

export function bladeTouches(
  blow: SwordBlow,
  point: THREE.Vector3,
  radius: number,
): boolean {
  if (point.y + radius < blow.low || point.y - radius > blow.high) return false;
  return Math.hypot(point.x - blow.x, point.z - blow.z) < blow.radius + radius;
}
