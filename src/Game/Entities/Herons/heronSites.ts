import { HERONS } from '../../../Config/herons';
import { WATER } from '../../../Config/water';
import type { HeronSite } from '../../../Types/herons';
import type { PlacementSet } from '../../../Types/placement';
import type Regions from '../../Sim/Regions/Regions';
import { seededRandom } from '../../Utils/random';
import type HeightField from '../../World/Terrain/HeightField';

const KOI_FIELDS = { x: 0, z: 1, school: 7 };
const NEIGHBOURS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
] as const;

export function findHeronSites(
  heightField: HeightField,
  regions: Regions,
  koi: PlacementSet,
): HeronSite[] {
  const { sites } = HERONS;
  const shore = shoreCells(heightField, regions);
  if (shore.length === 0) return [];
  const result: HeronSite[] = [];
  const spacing = sites.spacing * sites.spacing;
  const isFree = (x: number, z: number): boolean =>
    result.every((site) => (site.x - x) ** 2 + (site.z - z) ** 2 >= spacing);

  for (const [x, z] of koiCentres(koi)) {
    if (result.length >= HERONS.flocks.koi) break;
    let best = -1;
    let bestDistance = sites.koiReach * sites.koiReach;
    for (let i = 0; i < shore.length; i += 2) {
      const distance =
        ((shore[i] ?? 0) - x) ** 2 + ((shore[i + 1] ?? 0) - z) ** 2;
      if (distance >= bestDistance) continue;
      if (!isFree(shore[i] ?? 0, shore[i + 1] ?? 0)) continue;
      best = i;
      bestDistance = distance;
    }
    if (best < 0) continue;
    result.push({
      x: shore[best] ?? 0,
      z: shore[best + 1] ?? 0,
      nearKoi: true,
    });
  }

  const random = seededRandom(HERONS.seed);
  const order: number[] = [];
  for (let i = 0; i < shore.length / 2; i++) order.push(i);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    const swap = order[i] ?? 0;
    order[i] = order[j] ?? 0;
    order[j] = swap;
  }
  for (const cell of order) {
    if (result.length >= sites.count) break;
    const x = shore[cell * 2] ?? 0;
    const z = shore[cell * 2 + 1] ?? 0;
    if (isFree(x, z)) result.push({ x, z, nearKoi: false });
  }
  return result;
}

function koiCentres(koi: PlacementSet): [number, number][] {
  const rows = koi.types[0];
  if (!rows) return [];
  const sums = new Map<number, [number, number, number]>();
  for (let i = 0; i + koi.fieldCount <= rows.length; i += koi.fieldCount) {
    const school = rows[i + KOI_FIELDS.school] ?? 0;
    const sum = sums.get(school) ?? [0, 0, 0];
    sum[0] += rows[i + KOI_FIELDS.x] ?? 0;
    sum[1] += rows[i + KOI_FIELDS.z] ?? 0;
    sum[2]++;
    sums.set(school, sum);
  }
  return [...sums.values()].map(([x, z, count]) => [x / count, z / count]);
}

function shoreCells(heightField: HeightField, regions: Regions): number[] {
  const { step, innerRadius, shoreMin, shoreMax, waterDepth, maxSlope } =
    HERONS.sites;
  const cells = Math.floor(innerRadius / step);
  const size = cells * 2 + 1;
  const kind = new Uint8Array(size * size);
  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      const x = (col - cells) * step;
      const z = (row - cells) * step;
      if (x * x + z * z > innerRadius * innerRadius) continue;
      const height = heightField.getHeight(x, z) - WATER.level;
      if (height < -waterDepth) {
        kind[row * size + col] = 1;
        continue;
      }
      const slope =
        Math.hypot(
          heightField.getHeight(x + 1, z) - heightField.getHeight(x - 1, z),
          heightField.getHeight(x, z + 1) - heightField.getHeight(x, z - 1),
        ) / 2;
      if (slope > HERONS.sites.steepSlope || heightField.isCliff(x, z))
        kind[row * size + col] = 3;
      else if (height > shoreMin && height < shoreMax && slope < maxSlope)
        kind[row * size + col] = 2;
    }
  }

  const byWater: number[] = [];
  for (let row = 1; row < size - 1; row++) {
    for (let col = 1; col < size - 1; col++) {
      if (kind[row * size + col] !== 2) continue;
      const wet = NEIGHBOURS.some(
        ([dc, dr]) => kind[(row + dr) * size + col + dc] === 1,
      );
      if (wet) byWater.push(row * size + col);
    }
  }

  const reach = Math.ceil(HERONS.sites.roomRadius / step);
  const result: number[] = [];
  for (const cell of byWater) {
    const row = Math.floor(cell / size);
    const col = cell % size;
    let room = 0;
    let steep = false;
    for (let dr = -reach; dr <= reach; dr++) {
      for (let dc = -reach; dc <= reach; dc++) {
        const r = row + dr;
        const c = col + dc;
        if (r < 0 || c < 0 || r >= size || c >= size) continue;
        if (kind[r * size + c] === 2) room++;
        else if (kind[r * size + c] === 3) steep = true;
      }
    }
    if (steep || room < HERONS.sites.minShoreCells) continue;
    const x = (col - cells) * step;
    const z = (row - cells) * step;
    if (regions.borderDistance(x, z) < HERONS.sites.borderMargin) continue;
    result.push(x, z);
  }
  return result;
}
