import * as THREE from 'three';
import { FIRE } from '../../../Config/fire';
import type { ThingKind } from '../../../Types/fire';
import type { VillageId } from '../../../Types/villages';
import BurnableThing from './BurnableThing';

interface Part {
  readonly mesh: THREE.Mesh;
  readonly vertices: number[];
  readonly faces: number[];
}

type ThingRow = readonly [id: number, kind: ThingKind, isRoofed: number];

const MARK = '_item'; // each vertex's thing number, 0 never burns

function isRow(row: unknown): row is ThingRow {
  if (!Array.isArray(row)) return false;
  const [id, kind] = row as readonly unknown[];
  return (
    typeof id === 'number' &&
    typeof kind === 'string' &&
    kind in FIRE.things.kinds
  );
}

function rowsOf(root: THREE.Object3D): readonly ThingRow[] {
  const packed: unknown = root.userData.burnables;
  if (typeof packed !== 'string') return [];
  const rows: unknown = JSON.parse(packed);
  if (!Array.isArray(rows) || !rows.every(isRow))
    throw new Error('A village lists a thing the fire does not know');
  return rows;
}

function collect(mesh: THREE.Mesh, parts: Map<number, Part[]>): void {
  const { geometry } = mesh;
  const { index } = geometry;
  if (!geometry.hasAttribute(MARK)) return;
  const marks = geometry.getAttribute(MARK);
  geometry.deleteAttribute(MARK);
  if (!index) return;
  const own = new Map<number, Part>();
  const partOf = (id: number): Part => {
    const known = own.get(id);
    if (known) return known;
    const part = { mesh, vertices: [], faces: [] };
    own.set(id, part);
    parts.set(id, [...(parts.get(id) ?? []), part]);
    return part;
  };
  for (let vertex = 0; vertex < marks.count; vertex++) {
    const id = Math.round(marks.getX(vertex));
    if (id > 0) partOf(id).vertices.push(vertex);
  }
  for (let corner = 0; corner < index.count; corner += 3) {
    const id = Math.round(marks.getX(index.getX(corner)));
    if (id > 0)
      partOf(id).faces.push(
        index.getX(corner),
        index.getX(corner + 1),
        index.getX(corner + 2),
      );
  }
}

export function findThings(
  root: THREE.Object3D,
  village: VillageId,
): readonly BurnableThing[] {
  const parts = new Map<number, Part[]>();
  root.updateMatrixWorld(true);
  root.traverse((child) => {
    if (child instanceof THREE.Mesh) collect(child as THREE.Mesh, parts);
  });
  return rowsOf(root).flatMap(([id, kind, isRoofed]) => {
    const own = parts.get(id);
    if (!own) return [];
    return [
      new BurnableThing({ village, id, kind, isRoofed: isRoofed === 1 }, own),
    ];
  });
}
