import type * as THREE from 'three';
import type { AnimalStreamingConfig } from '../../../Types/animals';

export function wantsActive(
  isActive: boolean,
  distanceSquared: number,
  config: AnimalStreamingConfig,
): boolean {
  const radius = isActive
    ? config.activeRadius + config.activeMargin
    : config.activeRadius;
  return distanceSquared < radius * radius;
}

export function showBody(
  root: THREE.Object3D,
  holder: THREE.Object3D,
  shown: boolean,
): void {
  if (shown && !holder.parent) root.add(holder);
  else if (!shown && holder.parent) root.remove(holder);
}

export function tickMixer(
  mixer: THREE.AnimationMixer,
  pending: number,
  distanceSquared: number,
  frame: number,
  config: AnimalStreamingConfig,
): number {
  const near =
    distanceSquared < config.animationRadius * config.animationRadius;
  if (!near && frame % 2 !== 0) return pending;
  mixer.update(pending);
  return 0;
}
