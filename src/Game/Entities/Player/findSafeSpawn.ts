import { PLAYER } from '../../../Config/player';
import { TERRAIN } from '../../../Config/terrain';
import { WATER } from '../../../Config/water';
import type { SpawnGround } from '../../../Types/player';

const FULL_TURN = Math.PI * 2;
const NEIGHBOURS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const;

function isSafe(
  ground: SpawnGround,
  x: number,
  z: number,
  fresh: boolean,
): boolean {
  const spawn = PLAYER.spawn;
  const water = WATER.level;
  const height = ground.height(x, z);
  if (!(height > water + (fresh ? spawn.freshAboveWater : spawn.aboveWater))) {
    return false;
  }
  if (fresh) {
    if (height > TERRAIN.maxHeight * spawn.lowland) return false;
    for (const radius of spawn.dryRings) {
      for (let i = 0; i < spawn.ringDirections; i++) {
        const angle = (i / spawn.ringDirections) * FULL_TURN;
        const ring = ground.height(
          x + Math.cos(angle) * radius,
          z + Math.sin(angle) * radius,
        );
        if (!(ring > water + spawn.ringAboveWater)) return false;
      }
    }
  }
  for (const [stepX, stepZ] of NEIGHBOURS) {
    const neighbour = ground.height(
      x + stepX * spawn.neighbourStep,
      z + stepZ * spawn.neighbourStep,
    );
    if (
      !(neighbour > water + spawn.neighbourAboveWater) ||
      Math.abs(neighbour - height) > spawn.maxRise
    ) {
      return false;
    }
  }
  return ground.isOpen(x, z) && ground.isUnlocked(x, z);
}

export function findSafeSpawn(
  ground: SpawnGround,
  startX: number,
  startZ: number,
  fresh: boolean,
): { x: number; z: number; moved: boolean } | null {
  if (isSafe(ground, startX, startZ, fresh)) {
    return { x: startX, z: startZ, moved: false };
  }
  const { searchStep, searchRings, edgeMargin } = PLAYER.spawn;
  const limit = TERRAIN.width / 2 - edgeMargin;
  for (let ring = 1; ring <= searchRings; ring++) {
    for (let i = -ring; i <= ring; i++) {
      const offsets = [
        [i, -ring],
        [i, ring],
        [-ring, i],
        [ring, i],
      ] as const;
      for (const [offsetX, offsetZ] of offsets) {
        if (Math.abs(offsetX) !== ring && Math.abs(offsetZ) !== ring) continue;
        const x = startX + offsetX * searchStep;
        const z = startZ + offsetZ * searchStep;
        if (
          Math.abs(x) < limit &&
          Math.abs(z) < limit &&
          isSafe(ground, x, z, fresh)
        ) {
          return { x, z, moved: true };
        }
      }
    }
  }
  return null;
}
