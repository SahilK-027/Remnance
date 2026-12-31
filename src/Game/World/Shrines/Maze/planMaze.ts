import * as THREE from 'three';
import { MAZE } from '../../../../Config/maze';
import type {
  MazeLamp,
  MazeLayout,
  MazeNode,
  MazePlan,
  MazeSegment,
} from '../../../../Types/maze';

const HALF_STEPS = [-0.5, 0.5] as const;

export function mazeSpot(column: number, row: number): THREE.Vector3 {
  const { cell, cells } = MAZE;
  return new THREE.Vector3(
    (column - cells / 2) * cell,
    0,
    -(row - cells / 2) * cell,
  );
}

export function lampSpot({ cell, column, row }: MazeLamp): THREE.Vector3 {
  const { cell: size, lamp, wallFoot } = MAZE;
  const reach = size / 2 - wallFoot / 2 - lamp.clear;
  return mazeSpot(
    cell.column + 0.5 + (column * reach) / size,
    cell.row + 0.5 + (row * reach) / size,
  );
}

export function nearOf({ x, z }: THREE.Vector3): number {
  return Math.min(1, Math.hypot(x, z) / MAZE.motion.reach);
}

export function nodeKey(column: number, row: number): string {
  return `${String(column)},${String(row)}`;
}

export function planMaze(layout: MazeLayout): MazePlan {
  const segments = segmentsOf(layout);
  const nodes = nodesOf(segments);
  const runs = [...segments.keys()];
  for (const node of nodes.values()) {
    if (node.isRim || node.isPier) continue;
    const [first, second] = node.walls.map((wall) => runs[wall]);
    if (first === undefined || second === undefined) continue;
    for (const [index, run] of runs.entries())
      if (run === second) runs[index] = first;
  }
  const last = new Map<number, number>();
  for (const [index, { near }] of segments.entries()) {
    const run = runs[index] ?? index;
    last.set(run, Math.max(last.get(run) ?? 0, near));
  }
  for (const [index, segment] of segments.entries())
    segment.near = last.get(runs[index] ?? index) ?? segment.near;
  for (const node of nodes.values())
    node.near = Math.min(
      ...node.walls.map((wall) => segments[wall]?.near ?? 1),
    );
  return { segments, nodes };
}

function segmentsOf({ cells, east, north }: MazeLayout): MazeSegment[] {
  const segments: MazeSegment[] = [];
  const add = (column: number, row: number, isEast: boolean): void => {
    const near = nearOf(mazeSpot(column, row));
    segments.push({ column, row, isEast, near });
  };
  for (let column = 0; column < cells; column++) {
    for (let row = 0; row < cells; row++) {
      const index = column * cells + row;
      if (column < cells - 1 && east[index]) add(column + 1, row + 0.5, true);
      if (row < cells - 1 && north[index]) add(column + 0.5, row + 1, false);
    }
  }
  return segments;
}

function nodesOf(segments: readonly MazeSegment[]): Map<string, MazeNode> {
  const nodes = new Map<string, MazeNode>();
  for (const [index, { column, row, isEast }] of segments.entries()) {
    for (const half of HALF_STEPS) {
      const node = isEast
        ? nodeAt(nodes, column, row + half)
        : nodeAt(nodes, column + half, row);
      if (isEast) node.z.push(Math.sign(half));
      else node.x.push(-Math.sign(half));
      node.walls.push(index);
    }
  }
  for (const node of nodes.values()) {
    const { x, z } = node;
    const isStraight =
      (x.length === 2 && z.length === 0) || (z.length === 2 && x.length === 0);
    node.isPier = !node.isRim && !isStraight;
  }
  return nodes;
}

function nodeAt(
  nodes: Map<string, MazeNode>,
  column: number,
  row: number,
): MazeNode {
  const key = nodeKey(column, row);
  const known = nodes.get(key);
  if (known) return known;
  const { cells } = MAZE;
  const node: MazeNode = {
    column,
    row,
    x: [],
    z: [],
    walls: [],
    isRim: column === 0 || row === 0 || column === cells || row === cells,
    isPier: false,
    near: 1,
  };
  nodes.set(key, node);
  return node;
}
