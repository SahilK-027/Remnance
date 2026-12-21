import type { Footprint } from '../../../Types/trails';

const RIM_WIDTH = 0.4; // of the hoof's own radius
const HEEL_CUT = 0.82; // share of the half length behind the centre where the heel ends
const FROG_TIP = 0.25; // share of the half length ahead of the centre where the raised wedge ends
const FROG_SPREAD = 0.42; // half width of the wedge at the heel, of the hoof's half width
const FROG_DEPTH = 0.3; // press inside the wedge, 1 is full depth
const WALL = 0.35; // share of the radius over which the edge falls to full depth
const MIN_WEDGE = 0.6; // texels, a wedge thinner than this is lost

function smooth(value: number): number {
  const clamped = Math.min(1, Math.max(0, value));
  return clamped * clamped * (3 - 2 * clamped);
}

function pressAt(
  along: number,
  across: number,
  softness: number,
  rimStrength: number,
): number {
  const heel = -along / HEEL_CUT;
  const edge = Math.max(Math.hypot(along, across), heel);
  if (edge >= 1 + RIM_WIDTH) return 0;
  if (edge >= 1) {
    const ring = (edge - 1) / RIM_WIDTH;
    return -(1 - ring) * ring * 4 * rimStrength;
  }
  const press = smooth((1 - edge) / WALL);
  const wedge = (FROG_SPREAD * (FROG_TIP - along)) / (FROG_TIP + HEEL_CUT);
  const inWedge = smooth((wedge - Math.abs(across)) / softness + 0.5);
  return press * (1 - inWedge * (1 - FROG_DEPTH));
}

export function stampHoof(
  data: Uint8Array,
  resolution: number,
  centreX: number,
  centreZ: number,
  half: number,
  texel: number,
  footprint: Footprint,
  rimStrength: number,
): void {
  const { x, z, heading, length, width, strength } = footprint;
  const reach = Math.max(length, width) * (1 + RIM_WIDTH);
  const originX = centreX - half;
  const originZ = centreZ - half;
  const minX = Math.max(0, Math.floor((x - reach - originX) / texel));
  const maxX = Math.min(
    resolution - 1,
    Math.ceil((x + reach - originX) / texel),
  );
  const minZ = Math.max(0, Math.floor((z - reach - originZ) / texel));
  const maxZ = Math.min(
    resolution - 1,
    Math.ceil((z + reach - originZ) / texel),
  );
  const cos = Math.cos(heading);
  const sin = Math.sin(heading);
  const softness = (MIN_WEDGE * texel) / width;

  for (let row = minZ; row <= maxZ; row++) {
    const offsetZ = originZ + (row + 0.5) * texel - z;
    for (let col = minX; col <= maxX; col++) {
      const offsetX = originX + (col + 0.5) * texel - x;
      const value = pressAt(
        (offsetX * cos + offsetZ * sin) / length,
        (offsetZ * cos - offsetX * sin) / width,
        softness,
        rimStrength,
      );
      if (value === 0) continue;
      const index = row * resolution + col;
      const current = (data[index] ?? 128) - 128;
      const next = value * strength * 127;
      const deepest =
        current > 0 || next > 0
          ? Math.max(current, next)
          : Math.min(current, next);
      data[index] = Math.max(0, Math.min(255, 128 + deepest));
    }
  }
}
