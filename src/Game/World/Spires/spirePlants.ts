import { BUSH_FIELD, PLACEMENT_FIELD } from '../../../Config/placement';
import { SPIRES } from '../../../Config/spires';
import type { PackedLeaves } from '../../../Types/bushes';
import type { PlacementSet } from '../../../Types/placement';
import type { SpirePlants } from '../../../Types/spires';
import { seededRandom } from '../../Utils/random';

const BYTES_PER_LEAF = 7;

interface PlantData {
  readonly placement: PlacementSet;
  readonly clusters: PlacementSet;
}

export function addSpireFlowers(
  { placement, clusters }: PlantData,
  spires: readonly SpirePlants[],
): PlantData {
  const { flowerLift, flowerScale, seed } = SPIRES.plants;
  const random = seededRandom(seed + 1);
  const firstCluster = clusterCount(clusters);
  const added = placement.types.map((): number[] => []);
  for (const [index, spire] of spires.entries()) {
    for (const spot of spire.flowers) {
      const type = Math.floor(random() * placement.types.length);
      const row = new Array<number>(placement.fieldCount).fill(0);
      row[PLACEMENT_FIELD.x] = spot.x;
      row[PLACEMENT_FIELD.groundY] = spot.y + flowerLift;
      row[PLACEMENT_FIELD.z] = spot.z;
      row[PLACEMENT_FIELD.yaw] = random() * Math.PI * 2;
      row[PLACEMENT_FIELD.scale] = between(flowerScale, random());
      row[PLACEMENT_FIELD.cluster] = firstCluster + index;
      added[type]?.push(...row);
    }
  }
  return {
    placement: {
      fieldCount: placement.fieldCount,
      types: placement.types.map((rows, type) =>
        joined(rows, added[type] ?? []),
      ),
    },
    clusters: withClusters(clusters, spires),
  };
}

export function addSpireBushes(
  { placement, clusters }: PlantData,
  leaves: PackedLeaves,
  spires: readonly SpirePlants[],
): PlantData & { readonly leaves: PackedLeaves } {
  const { bushScale, seed } = SPIRES.plants;
  const random = seededRandom(seed + 2);
  const rows = placement.types[0] ?? new Float32Array();
  const bushCount = rows.length / placement.fieldCount;
  const leavesPerBush = leaves.count / bushCount;
  const bushBytes = leavesPerBush * BYTES_PER_LEAF;
  const firstCluster = clusterCount(clusters);
  const added: number[] = [];
  const copied: number[] = [];
  const bytes = new Uint8Array(leaves.sizes.buffer, leaves.sizes.byteOffset);
  for (const [index, spire] of spires.entries()) {
    for (const spot of spire.bushes) {
      const scale = between(bushScale, random());
      const row = new Array<number>(placement.fieldCount).fill(0);
      row[BUSH_FIELD.x] = spot.x;
      row[BUSH_FIELD.groundY] = spot.y;
      row[BUSH_FIELD.z] = spot.z;
      row[BUSH_FIELD.scaleX] = scale;
      row[BUSH_FIELD.scaleY] = scale;
      row[BUSH_FIELD.scaleZ] = scale;
      row[BUSH_FIELD.cluster] = firstCluster + index;
      added.push(...row);
      const template = Math.floor(random() * bushCount) * bushBytes;
      copied.push(...bytes.subarray(template, template + bushBytes));
    }
  }
  return {
    placement: {
      fieldCount: placement.fieldCount,
      types: [joined(rows, added)],
    },
    clusters: withClusters(clusters, spires),
    leaves: withLeaves(leaves, copied),
  };
}

function withClusters(
  clusters: PlacementSet,
  spires: readonly SpirePlants[],
): PlacementSet {
  const centres = spires.flatMap(({ x, z }) => [x, z]);
  return {
    fieldCount: clusters.fieldCount,
    types: [joined(clusters.types[0] ?? new Float32Array(), centres)],
  };
}

function withLeaves(
  leaves: PackedLeaves,
  copied: readonly number[],
): PackedLeaves {
  const length = leaves.count * BYTES_PER_LEAF;
  const bytes = new Uint8Array(length + copied.length);
  bytes.set(
    new Uint8Array(leaves.sizes.buffer, leaves.sizes.byteOffset, length),
  );
  bytes.set(copied, length);
  return {
    count: leaves.count + copied.length / BYTES_PER_LEAF,
    points: new Int8Array(bytes.buffer),
    sizes: bytes,
  };
}

function clusterCount(clusters: PlacementSet): number {
  return (clusters.types[0]?.length ?? 0) / clusters.fieldCount;
}

function joined(rows: Float32Array, added: readonly number[]): Float32Array {
  const out = new Float32Array(rows.length + added.length);
  out.set(rows);
  out.set(added, rows.length);
  return out;
}

function between(
  [low, high]: readonly [number, number],
  share: number,
): number {
  return low + (high - low) * share;
}
