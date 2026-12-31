import * as THREE from 'three';
import { KEY_CRYSTALS } from '../../../Config/keyCrystals';
import type { CrystalCut } from '../../../Types/keyCrystals';
import { seededRandom } from '../../Utils/random';

interface Sheet {
  readonly places: number[];
  readonly faces: number[]; // direction the face looks
  readonly edges: number[]; // to the nearest edge of the face
  readonly heights: number[]; // -1 at the lower tip, 0 at the belt, 1 at the top
  readonly slots: number[]; // which crystal
}

export interface CrystalGems {
  readonly geometry: THREE.BufferGeometry;
  readonly outlines: readonly THREE.Vector4[]; // half width, top, bottom, belt height
}

const SEED = 41;
const WIDTH_VARIETY = 0.1; // of a corner's radius
const TURN_VARIETY = 0.11;
const HEIGHT_VARIETY = 0.0175;
const SHORTEST_TOP = 0.12; // belt to top is never taken as less, so flat crystals keep their shading
const SLICE = { width: 1.15, rise: 0.09, belt: 0.12 }; // a sliced crystal turns its low corner to the camera, so its glow stays under the slice

function buildFaces(cut: CrystalCut, slot: number): THREE.Vector3[][] {
  const { sides, top, slant, tip } = cut;
  const random = seededRandom(SEED + slot);
  const vary = (reach: number): number => (random() * 2 - 1) * reach;
  const start = random() * Math.PI * 2;
  const corners = Array.from({ length: sides }, () => ({
    width: 1 + vary(WIDTH_VARIETY),
    shift: vary(TURN_VARIETY),
  }));
  const rings = cut.rings.map(([radius, height], row) =>
    corners.map(({ width, shift }, side) => {
      const angle = start + (side / sides) * Math.PI * 2 + shift;
      const x = Math.cos(angle) * radius * width;
      const z = Math.sin(angle) * radius * width;
      const lift =
        slant !== undefined && row === 0 ? slant * x : vary(HEIGHT_VARIETY);
      return new THREE.Vector3(x, height + lift, z);
    }),
  );
  const peak = new THREE.Vector3(0, top ?? 0, 0);
  const foot = new THREE.Vector3(0, tip, 0);
  const faces: THREE.Vector3[][] = [];
  const [first = []] = rings;
  if (slant !== undefined) faces.push([...first].reverse());
  for (let side = 0; side < sides; side++) {
    const next = (side + 1) % sides;
    const strip = rings.map((ring) => [ring[side], ring[next]] as const);
    let above: readonly [THREE.Vector3, THREE.Vector3] | null = null;
    for (const [here, beside] of strip) {
      if (!here || !beside) continue;
      if (above) faces.push([above[0], above[1], beside, here]);
      else if (slant === undefined) faces.push([peak, beside, here]);
      above = [here, beside];
    }
    if (above) faces.push([above[0], above[1], foot]);
  }
  return faces;
}

function middleOf(corners: readonly THREE.Vector3[]): THREE.Vector3 {
  const middle = new THREE.Vector3();
  let around = 0;
  for (const [index, corner] of corners.entries()) {
    const next = corners[(index + 1) % corners.length] ?? corner;
    const last = corners.at(index - 1) ?? corner;
    const weight = corners.length === 3 ? next.distanceTo(last) : 1;
    middle.addScaledVector(corner, weight);
    around += weight;
  }
  return middle.divideScalar(around);
}

function addFace(
  sheet: Sheet,
  corners: readonly THREE.Vector3[],
  slot: number,
  height: (y: number) => number,
): void {
  const middle = middleOf(corners);
  const normal = new THREE.Vector3();
  const cross = new THREE.Vector3();
  const near = new THREE.Vector3();
  const line = new THREE.Line3();
  for (const [index, corner] of corners.entries()) {
    const next = corners[(index + 1) % corners.length] ?? corner;
    normal.add(cross.crossVectors(corner, next));
  }
  normal.normalize();
  for (const [index, corner] of corners.entries()) {
    const next = corners[(index + 1) % corners.length] ?? corner;
    line.set(corner, next).closestPointToPoint(middle, false, near);
    for (const point of [corner, next, middle]) {
      sheet.places.push(point.x, point.y, point.z);
      sheet.faces.push(normal.x, normal.y, normal.z);
      sheet.edges.push(point === middle ? near.distanceTo(middle) : 0);
      sheet.heights.push(height(point.y));
      sheet.slots.push(slot);
    }
  }
}

function addCrystal(
  sheet: Sheet,
  cut: CrystalCut,
  slot: number,
): THREE.Vector4 {
  const { top, slant, tip, belt, rings } = cut;
  const faces = buildFaces(cut, slot);
  const points = faces.flat();
  const high = Math.max(...points.map((point) => point.y));
  const low = Math.min(...points.map((point) => point.y));
  const wide = Math.max(...points.map((point) => Math.hypot(point.x, point.z)));
  const rise = Math.max((top ?? high) - belt, SHORTEST_TOP);
  const height = (y: number): number =>
    (y - belt) / (y > belt ? rise : belt - tip);
  for (const corners of faces) addFace(sheet, corners, slot, height);
  if (slant === undefined) return new THREE.Vector4(wide, high, low, belt);
  const shoulder = rings[0]?.[1] ?? belt;
  return new THREE.Vector4(
    wide * SLICE.width,
    shoulder + SLICE.rise,
    low,
    Math.min(belt, shoulder - SLICE.belt),
  );
}

export function crystalGems(count: number): CrystalGems {
  const sheet: Sheet = {
    places: [],
    faces: [],
    edges: [],
    heights: [],
    slots: [],
  };
  const cuts: readonly CrystalCut[] = KEY_CRYSTALS.cuts;
  const outlines: THREE.Vector4[] = [];
  for (let slot = 0; slot < count; slot++) {
    const cut = cuts[slot % cuts.length];
    if (cut) outlines.push(addCrystal(sheet, cut, slot));
  }
  const geometry = new THREE.BufferGeometry();
  const set = (name: string, values: number[], size: number): void => {
    geometry.setAttribute(name, new THREE.Float32BufferAttribute(values, size));
  };
  set('position', sheet.places, 3);
  set('aFace', sheet.faces, 3);
  set('aEdge', sheet.edges, 1);
  set('aHeight', sheet.heights, 1);
  set('aSlot', sheet.slots, 1);
  return { geometry, outlines };
}
