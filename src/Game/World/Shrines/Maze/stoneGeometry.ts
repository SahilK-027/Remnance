import * as THREE from 'three';
import type { StoneFace, StonePoint } from '../../../../Types/maze';

const SIZES = { position: 3, normal: 3, uv: 2, uv1: 2 } as const;
const PLAIN = [0.34, 0.98] as const; // heights of the plinth's flat part, plain stone every new face borrows its look from

type StoneAttribute = keyof typeof SIZES;
type StoneLists = Record<StoneAttribute, number[]>;

const NAMES = Object.keys(SIZES) as StoneAttribute[];

export const STONE_STRIP = PLAIN[1] - PLAIN[0];

export function flatten(geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  return geometry.index ? geometry.toNonIndexed() : geometry;
}

export function cornersOf(geometry: THREE.BufferGeometry): number[] {
  const { index } = geometry;
  const count = index?.count ?? geometry.getAttribute('position').count;
  return [...Array(count).keys()].map((corner) =>
    index ? index.getX(corner) : corner,
  );
}

export function profileOf(
  geometry: THREE.BufferGeometry,
  axis: 'x' | 'z',
): [number, number][] {
  const position = geometry.getAttribute('position');
  const rows = new Map<number, number>();
  for (let i = 0; i < position.count; i++) {
    const y = Math.round(position.getY(i) * 100) / 100;
    const out = Math.abs(axis === 'x' ? position.getX(i) : position.getZ(i));
    rows.set(y, Math.max(rows.get(y) ?? 0, out));
  }
  return [...rows].sort(([low], [high]) => low - high);
}

export function addStone(
  geometry: THREE.BufferGeometry,
  faces: readonly StoneFace[],
): THREE.BufferGeometry {
  const uv = geometry.getAttribute('uv');
  const light = geometry.getAttribute('uv1');
  const [stone, high] = PLAIN.map((y) => nearestTo(geometry, y));
  if (stone === undefined || high === undefined)
    throw new Error('The maze stone has no plain strip');
  const u = uv.getX(stone);
  const vLow = uv.getY(stone);
  const vHigh = uv.getY(high);
  const lists = listsOf(flatten(geometry));
  for (const face of faces) {
    for (const [x, y, z] of trianglesOf(face)) {
      const turn = (y / STONE_STRIP) % 2;
      const share = 0.08 + 0.84 * (turn > 1 ? 2 - turn : turn);
      lists.position.push(x, y, z);
      lists.normal.push(...face.normal);
      lists.uv.push(u + (x + z) * 0.2, vLow + (vHigh - vLow) * share);
      lists.uv1.push(light.getX(stone), light.getY(stone));
    }
  }
  return geometryOf(lists);
}

export function mirror(geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  const lists = listsOf(flatten(geometry));
  const mirrored = emptyLists();
  const count = lists.position.length / SIZES.position;
  for (let corner = 0; corner < count; corner += 3) {
    for (const from of [corner, corner + 2, corner + 1]) {
      for (const name of NAMES) {
        const values = valuesAt(lists, name, from);
        if (SIZES[name] === 3) values[0] = -(values[0] ?? 0);
        mirrored[name].push(...values);
      }
    }
  }
  return geometryOf(mirrored);
}

export function cut(
  geometry: THREE.BufferGeometry,
  reach: (point: THREE.Vector3Like) => number,
): THREE.BufferGeometry {
  const lists = listsOf(flatten(geometry));
  const kept = emptyLists();
  const count = lists.position.length / SIZES.position;
  for (let corner = 0; corner < count; corner += 3) {
    const face = [corner, corner + 1, corner + 2].map((at) => {
      const point = pointAt(lists, at);
      const [x = 0, y = 0, z = 0] = point.position;
      return { point, inside: reach({ x, y, z }) };
    });
    const shape: StoneLists[] = [];
    for (const [k, own] of face.entries()) {
      const next = face[(k + 1) % 3] ?? own;
      if (own.inside >= 0) shape.push(own.point);
      if (own.inside * next.inside < 0)
        shape.push(
          between(
            own.point,
            next.point,
            own.inside / (own.inside - next.inside),
          ),
        );
    }
    for (let k = 1; k + 1 < shape.length; k++)
      for (const point of [shape[0], shape[k], shape[k + 1]])
        if (point) for (const name of NAMES) kept[name].push(...point[name]);
  }
  return geometryOf(kept);
}

function trianglesOf({ corners, normal }: StoneFace): StonePoint[] {
  const [a, b, c, d] = corners;
  const start = new THREE.Vector3(...a);
  const along = new THREE.Vector3(...b).sub(start);
  const across = new THREE.Vector3(...c).sub(start);
  const isFront = along.cross(across).dot(new THREE.Vector3(...normal)) > 0;
  return isFront ? [a, b, c, a, c, d] : [a, c, b, a, d, c];
}

function nearestTo(geometry: THREE.BufferGeometry, height: number): number {
  const position = geometry.getAttribute('position');
  let best = 0;
  for (let i = 0; i < position.count; i++)
    if (
      Math.abs(position.getY(i) - height) <
      Math.abs(position.getY(best) - height)
    )
      best = i;
  return best;
}

function between(from: StoneLists, to: StoneLists, share: number): StoneLists {
  const point = emptyLists();
  for (const name of NAMES)
    point[name] = from[name].map(
      (value, i) => value + ((to[name][i] ?? value) - value) * share,
    );
  return point;
}

function pointAt(lists: StoneLists, corner: number): StoneLists {
  const point = emptyLists();
  for (const name of NAMES) point[name] = valuesAt(lists, name, corner);
  return point;
}

function valuesAt(
  lists: StoneLists,
  name: StoneAttribute,
  corner: number,
): number[] {
  const size = SIZES[name];
  return lists[name].slice(corner * size, (corner + 1) * size);
}

function emptyLists(): StoneLists {
  return { position: [], normal: [], uv: [], uv1: [] };
}

function listsOf(geometry: THREE.BufferGeometry): StoneLists {
  const lists = emptyLists();
  for (const name of NAMES) {
    const attribute = geometry.getAttribute(name);
    for (let i = 0; i < attribute.count; i++)
      for (let part = 0; part < SIZES[name]; part++)
        lists[name].push(attribute.getComponent(i, part));
  }
  return lists;
}

function geometryOf(lists: StoneLists): THREE.BufferGeometry {
  const geometry = new THREE.BufferGeometry();
  for (const name of NAMES)
    geometry.setAttribute(
      name,
      new THREE.Float32BufferAttribute(lists[name], SIZES[name]),
    );
  return geometry;
}
