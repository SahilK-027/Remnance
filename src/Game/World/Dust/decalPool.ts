import type { DustDecal } from '../../../Types/dust';

export function startDecal(decal: DustDecal, duration: number): void {
  decal.time = 0;
  decal.duration = duration;
  decal.progress.value = 0;
  decal.mesh.visible = true;
}

export function advanceDecals(pool: readonly DustDecal[], delta: number): void {
  for (const decal of pool) {
    if (!decal.mesh.visible) continue;
    decal.time += delta / decal.duration;
    if (decal.time >= 1) decal.mesh.visible = false;
    else decal.progress.value = decal.time;
  }
}

export function destroyDecals(pool: readonly DustDecal[]): void {
  for (const decal of pool) {
    decal.mesh.geometry.dispose();
    decal.material.dispose();
    decal.mesh.removeFromParent();
  }
}
