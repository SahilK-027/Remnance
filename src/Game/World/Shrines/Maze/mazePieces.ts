import type * as THREE from 'three';
import { MAZE } from '../../../../Config/maze';
import type { StoneFace } from '../../../../Types/maze';
import {
  addStone,
  cornersOf,
  cut,
  mirror,
  profileOf,
  STONE_STRIP,
} from './stoneGeometry';

export type WallSide = 1 | -1;
export type PierQuarter = readonly [WallSide, WallSide]; // the corner it fills, along hall x and z

const PIER = { grow: 0.22, lift: 0.74 } as const; // a stone that ends a wall must be wider than every moulding that runs into it: shaft 0.73 half wide, its head starts just over the wall top
const SHAFT_HALF = 0.51; // the post model's own shaft
const SHAFT_MIDDLE = 3; // stones above this height rise with the head
const WALL_END = 2.78; // the wall model stops here, before the next cell line
const BAY = MAZE.cell / 2;
const HEAD = 6.88; // the head block rests on the walls from here up
const CORE = 0.45; // plain middle of a pier, always inside the walls that meet there
const PLINTH_TOP = 2; // the shaft is plain above this height
const TRIM_POINTS = 40; // the carved panel has fewer points than this, the stone body more
const PANEL_POINTS = 8;
const PATTERN_RISE = 0.06;
const SAME_SPOT = 0.002;
const SIDES = [-1, 1] as const;

export const PIER_HALF = 0.95; // widest part of a pier
export const PIER_QUARTERS: readonly PierQuarter[] = [
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
];

export function wallPiece(
  source: THREE.BufferGeometry,
  isMirrored: boolean,
): THREE.BufferGeometry {
  const wall = plainWall(source);
  const whole = isBody(source)
    ? closeEnd(closeEnd(wall, WALL_END), -WALL_END)
    : wall;
  return isMirrored ? mirror(whole) : whole;
}

export function runPiece(
  source: THREE.BufferGeometry,
  side: WallSide,
  isMirrored: boolean,
): THREE.BufferGeometry {
  const run = plainWall(source);
  carryOn(run, side);
  return isMirrored ? mirror(run) : run;
}

export function pierHead(source: THREE.BufferGeometry): THREE.BufferGeometry {
  const head = cut(shapePier(source), ({ y }) => y - HEAD);
  if (!isBody(source)) return head;
  const half = SHAFT_HALF + PIER.grow;
  const faces: StoneFace[] = [
    {
      corners: [
        [-half, HEAD, -half],
        [half, HEAD, -half],
        [half, HEAD, half],
        [-half, HEAD, half],
      ],
      normal: [0, -1, 0],
    },
  ];
  for (let low = 0; low < HEAD; low += STONE_STRIP) {
    const high = Math.min(low + STONE_STRIP, HEAD);
    for (const side of SIDES) {
      const out = CORE * side;
      faces.push(
        {
          corners: [
            [out, low, -CORE],
            [out, low, CORE],
            [out, high, CORE],
            [out, high, -CORE],
          ],
          normal: [side, 0, 0],
        },
        {
          corners: [
            [-CORE, low, out],
            [CORE, low, out],
            [CORE, high, out],
            [-CORE, high, out],
          ],
          normal: [0, 0, side],
        },
      );
    }
  }
  return addStone(head, faces);
}

export function pierQuarter(
  source: THREE.BufferGeometry,
  [sideX, sideZ]: PierQuarter,
): THREE.BufferGeometry {
  const pier = shapePier(source);
  const below = cut(pier, ({ y }) => HEAD - y);
  const half = cut(below, ({ x }) => x * sideX);
  const quarter = cut(half, ({ z }) => z * sideZ);
  if (!isBody(source)) return quarter;
  const rows = profileOf(pier, 'x').filter(([y]) => y < PLINTH_TOP);
  const [plinthTop, shaft] = rows.at(-1) ?? [0, SHAFT_HALF + PIER.grow];
  let top = plinthTop;
  for (let y = STONE_STRIP * 2; y < HEAD; y += STONE_STRIP) {
    if (y <= top + 0.01) continue;
    rows.push([y, shaft]);
    top = y;
  }
  rows.push([HEAD, shaft]);
  const faces: StoneFace[] = [];
  for (const [index, [low, lowOut]] of rows.entries()) {
    const next = rows[index + 1];
    if (!next) break;
    const [high, highOut] = next;
    faces.push(
      {
        corners: [
          [0, low, 0],
          [sideX * lowOut, low, 0],
          [sideX * highOut, high, 0],
          [0, high, 0],
        ],
        normal: [0, 0, -sideZ],
      },
      {
        corners: [
          [0, low, 0],
          [0, low, sideZ * lowOut],
          [0, high, sideZ * highOut],
          [0, high, 0],
        ],
        normal: [-sideX, 0, 0],
      },
    );
  }
  return addStone(quarter, faces);
}

export function pierHeight(source: THREE.BufferGeometry): number {
  const pier = shapePier(source);
  pier.computeBoundingBox();
  return pier.boundingBox?.max.y ?? 0;
}

function isBody(source: THREE.BufferGeometry): boolean {
  return source.getAttribute('position').count > TRIM_POINTS;
}

function shapePier(source: THREE.BufferGeometry): THREE.BufferGeometry {
  const geometry = source.clone();
  const position = geometry.getAttribute('position');
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const y = position.getY(i);
    const z = position.getZ(i);
    position.setXYZ(
      i,
      x + Math.sign(x) * PIER.grow,
      y > SHAFT_MIDDLE ? y + PIER.lift : y,
      z + Math.sign(z) * PIER.grow,
    );
  }
  return geometry;
}

function plainWall(source: THREE.BufferGeometry): THREE.BufferGeometry {
  const geometry = source.clone();
  fitPattern(geometry);
  evenLight(geometry);
  return geometry;
}

function fitPattern(geometry: THREE.BufferGeometry): void {
  const uv = geometry.getAttribute('uv');
  if (uv.count !== PANEL_POINTS) return;
  const position = geometry.getAttribute('position');
  for (let i = 0; i < uv.count; i++)
    uv.setXY(i, 0.5 + position.getX(i) / MAZE.cell, uv.getY(i) + PATTERN_RISE);
}

function otherEnds(geometry: THREE.BufferGeometry): (number | null)[] {
  const position = geometry.getAttribute('position');
  const partners = new Array<number | null>(position.count).fill(null);
  const corners = cornersOf(geometry);
  for (let start = 0; start < corners.length; start += 3) {
    const face = corners.slice(start, start + 3);
    for (const i of face) {
      for (const j of face) {
        const isAcross = position.getX(i) * position.getX(j) < 0;
        const gap = Math.hypot(
          position.getY(i) - position.getY(j),
          position.getZ(i) - position.getZ(j),
        );
        if (!isAcross || gap >= SAME_SPOT) continue;
        partners[i] = j;
        partners[j] = i;
      }
    }
  }
  return partners;
}

function faceMiddles(geometry: THREE.BufferGeometry): [number, number][] {
  const position = geometry.getAttribute('position');
  const boxes = Array.from({ length: position.count }, () => ({
    low: Infinity,
    high: -Infinity,
    back: Infinity,
    front: -Infinity,
  }));
  const corners = cornersOf(geometry);
  for (let start = 0; start < corners.length; start += 3) {
    const face = corners.slice(start, start + 3);
    for (const own of face) {
      const box = boxes[own];
      if (!box) continue;
      for (const other of face) {
        box.low = Math.min(box.low, position.getY(other));
        box.high = Math.max(box.high, position.getY(other));
        box.back = Math.min(box.back, position.getZ(other));
        box.front = Math.max(box.front, position.getZ(other));
      }
    }
  }
  return boxes.map(({ low, high, back, front }) => [
    (low + high) / 2,
    (back + front) / 2,
  ]);
}

function evenLight(geometry: THREE.BufferGeometry): void {
  const position = geometry.getAttribute('position');
  const light = geometry.getAttribute('uv1');
  const partners = otherEnds(geometry);
  const faces = faceMiddles(geometry);
  const middles = partners.map((partner, i): [number, number] => {
    const other = partner ?? i;
    return [
      (light.getX(i) + light.getX(other)) / 2,
      (light.getY(i) + light.getY(other)) / 2,
    ];
  });
  const matching = (
    i: number,
    [height, depth]: readonly [number, number],
    own: [number, number],
  ): [number, number] => {
    let best = Infinity;
    let found = own;
    for (const [k, partner] of partners.entries()) {
      const face = faces[k];
      const middle = middles[k];
      if (partner === null || !face || !middle) continue;
      const distance =
        Math.abs(position.getY(k) - position.getY(i)) +
        Math.abs(position.getZ(k) + position.getZ(i)) +
        Math.abs(face[0] - height) +
        Math.abs(face[1] - depth);
      if (distance >= best) continue;
      best = distance;
      found = middle;
    }
    return found;
  };
  for (const [i, own] of middles.entries()) {
    const face = faces[i];
    if (partners[i] === null || !face) continue;
    const [height, depth] = face;
    let [x, y] = own;
    if (Math.abs(depth) < 0.01) {
      const other = matching(i, face, own);
      x = (x + other[0]) / 2;
      y = (y + other[1]) / 2;
    } else if (depth < 0) [x, y] = matching(i, [height, -depth], own);
    light.setXY(i, x, y);
  }
}

function carryOn(geometry: THREE.BufferGeometry, side: WallSide): void {
  const position = geometry.getAttribute('position');
  const uv = geometry.getAttribute('uv');
  const light = geometry.getAttribute('uv1');
  const moves = otherEnds(geometry).map((partner, i) => {
    if (partner === null)
      return {
        x: side * WALL_END,
        u: uv.getX(i),
        light: [light.getX(i), light.getY(i)] as const,
      };
    const isOuter = Math.sign(position.getX(i)) === side;
    const near = isOuter ? i : partner;
    const far = isOuter ? partner : i;
    const slope = (uv.getX(near) - uv.getX(far)) / (2 * WALL_END);
    return {
      x: side * (isOuter ? BAY : WALL_END),
      u: uv.getX(near) + (isOuter ? slope * (BAY - WALL_END) : 0),
      light: [light.getX(near), light.getY(near)] as const,
    };
  });
  for (const [i, move] of moves.entries()) {
    position.setX(i, move.x);
    uv.setX(i, move.u);
    light.setXY(i, ...move.light);
  }
}

function closeEnd(
  geometry: THREE.BufferGeometry,
  x: number,
): THREE.BufferGeometry {
  const rows = profileOf(geometry, 'z');
  const faces: StoneFace[] = [];
  for (const [index, [low, lowOut]] of rows.entries()) {
    const next = rows[index + 1];
    if (!next) break;
    const [high, highOut] = next;
    faces.push({
      corners: [
        [x, low, -lowOut],
        [x, low, lowOut],
        [x, high, highOut],
        [x, high, -highOut],
      ],
      normal: [Math.sign(x), 0, 0],
    });
  }
  return addStone(geometry, faces);
}
