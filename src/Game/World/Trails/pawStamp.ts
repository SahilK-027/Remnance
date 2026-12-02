import type { Footprint } from '../../../Types/trails';

const TOE_FORWARD = [0.24, 0.6, 0.6, 0.24]; // of the half length, outer, inner, inner, outer
const TOE_ACROSS = [-0.8, -0.28, 0.28, 0.8]; // of the half width
const RIM_WIDTH = 0.5; // of a pad's own radius
const SHAPE_FIELDS = 5; // centre along, centre across, radius along, radius across, depth
const SHAPES = new Float32Array(9 * SHAPE_FIELDS); // heel pad, then a toe and a claw each

function smooth(value: number): number {
  return value * value * (3 - 2 * value);
}

function buildPaw(
  length: number,
  width: number,
  gait: number,
  texel: number,
): number {
  const splay = 1 + 0.28 * gait;
  const claw = 0.3 + 0.7 * gait;
  let count = 0;
  const put = (
    along: number,
    across: number,
    radiusAlong: number,
    radiusAcross: number,
    depth: number,
  ): void => {
    const offset = count * SHAPE_FIELDS;
    SHAPES[offset] = along;
    SHAPES[offset + 1] = across;
    SHAPES[offset + 2] = Math.max(radiusAlong, texel * 0.9);
    SHAPES[offset + 3] = Math.max(radiusAcross, texel * 0.9);
    SHAPES[offset + 4] = depth;
    count++;
  };
  put(-0.36 * length, 0, 0.58 * length, 0.68 * width, 1);
  for (let i = 0; i < 4; i++) {
    const toeAlong = (TOE_FORWARD[i] ?? 0) * length - 0.12 * length * gait;
    const toeAcross = (TOE_ACROSS[i] ?? 0) * width * splay;
    put(toeAlong, toeAcross, (0.3 + 0.12 * gait) * length, 0.3 * width, 0.8);
    put(
      toeAlong + (0.36 + 0.1 * gait) * length,
      toeAcross * 1.05,
      0.1 * length,
      0.08 * width,
      0.55 * claw,
    );
  }
  return count;
}

export function stampPaw(
  data: Uint8Array,
  resolution: number,
  centreX: number,
  centreZ: number,
  half: number,
  texel: number,
  footprint: Footprint,
  rimStrength: number,
): void {
  const length = footprint.pawLength;
  const width = footprint.pawWidth;
  const gait = footprint.gait;
  const count = buildPaw(length, width, gait, texel);
  const kick = gait > 0.25 ? (gait - 0.25) / 0.75 : 0;
  const moundAlong = -1.2 * length;
  const moundRadiusAlong = 0.6 * length;
  const moundRadiusAcross = 0.75 * width;
  const reach = length * (kick > 0 ? 1.95 : 1.5) + 0.02;
  const originX = centreX - half;
  const originZ = centreZ - half;
  const minX = Math.max(0, Math.floor((footprint.x - reach - originX) / texel));
  const maxX = Math.min(
    resolution - 1,
    Math.ceil((footprint.x + reach - originX) / texel),
  );
  const minZ = Math.max(0, Math.floor((footprint.z - reach - originZ) / texel));
  const maxZ = Math.min(
    resolution - 1,
    Math.ceil((footprint.z + reach - originZ) / texel),
  );
  if (minX > maxX || minZ > maxZ) return;
  const cos = Math.cos(footprint.heading);
  const sin = Math.sin(footprint.heading);
  const scale = footprint.strength * 127;
  const rimLimit = (1 + RIM_WIDTH) * (1 + RIM_WIDTH);

  for (let row = minZ; row <= maxZ; row++) {
    const offsetZ = originZ + (row + 0.5) * texel - footprint.z;
    for (let col = minX; col <= maxX; col++) {
      const offsetX = originX + (col + 0.5) * texel - footprint.x;
      const along = offsetX * cos + offsetZ * sin;
      const across = -offsetX * sin + offsetZ * cos;
      let best = 0;
      let nearestRim = Infinity;
      for (let i = 0; i < count; i++) {
        const offset = i * SHAPE_FIELDS;
        const edgeAlong =
          (along - (SHAPES[offset] ?? 0)) / (SHAPES[offset + 2] ?? 1);
        const edgeAcross =
          (across - (SHAPES[offset + 1] ?? 0)) / (SHAPES[offset + 3] ?? 1);
        const distanceSquared = edgeAlong * edgeAlong + edgeAcross * edgeAcross;
        if (distanceSquared < 1) {
          const inside = smooth(
            Math.min(1, Math.max(0, (1 - Math.sqrt(distanceSquared)) / 0.5)),
          );
          best = Math.max(best, inside * (SHAPES[offset + 4] ?? 0));
        } else if (distanceSquared < rimLimit) {
          nearestRim = Math.min(nearestRim, Math.sqrt(distanceSquared));
        }
      }
      let value: number;
      if (best > 0) {
        value = best;
      } else if (nearestRim < Infinity) {
        const ring = (nearestRim - 1) / RIM_WIDTH;
        value = -(1 - ring) * ring * 4 * rimStrength;
      } else if (kick > 0) {
        const edgeAlong = (along - moundAlong) / moundRadiusAlong;
        const edgeAcross = across / moundRadiusAcross;
        const distanceSquared = edgeAlong * edgeAlong + edgeAcross * edgeAcross;
        if (distanceSquared >= 1) continue;
        value =
          -smooth(1 - Math.sqrt(distanceSquared)) *
          0.9 *
          kick *
          rimStrength *
          2;
      } else {
        continue;
      }
      const index = row * resolution + col;
      const current = (data[index] ?? 128) - 128;
      const next = value * scale;
      const deepest =
        current > 0 || next > 0
          ? Math.max(current, next)
          : Math.min(current, next);
      data[index] = Math.max(0, Math.min(255, 128 + deepest));
    }
  }
}
