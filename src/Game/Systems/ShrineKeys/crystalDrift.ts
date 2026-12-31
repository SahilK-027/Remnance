import * as THREE from 'three';
import { KEY_CRYSTALS } from '../../../Config/keyCrystals';

interface Sheet {
  readonly places: number[];
  readonly drifts: number[]; // turn per second, rise, phase, place in the colours
  readonly glints: number[]; // reach right and up on screen, phase, rate
  readonly opacities: number[];
  readonly faces: number[];
}

type Four = readonly [number, number, number, number];

const RIBBON_STEPS = 44;
const GOLDEN_TURN = 2.4; // spreads things evenly round the crystal
const GOLDEN_SHARE = 0.618; // spreads values evenly between two ends
const HEIGHT_SHARE = 0.382; // the same for heights, so they do not follow the sizes
const STILL: Four = [0, 0, 0, 0];
const SPECK_LENGTH = 1.6; // of its width
const SPECK_POINTS = [
  [0, SPECK_LENGTH, 0],
  [1, 0, 0],
  [0, 0, -1],
  [-1, 0, 0],
  [0, 0, 1],
  [0, -SPECK_LENGTH, 0],
] as const;
const STAR_POINTS = 8;
const STAR_WIDTH = 0.7; // of its height
const BURST_RATE = -1; // the shader reads it as a star of the pickup

function spread(index: number, [from, to]: readonly [number, number]): number {
  return THREE.MathUtils.lerp(from, to, (index * GOLDEN_SHARE) % 1);
}

function addPoint(
  sheet: Sheet,
  place: readonly [number, number, number],
  drift: Four,
  glint: Four,
  opacity: number,
): void {
  sheet.places.push(...place);
  sheet.drifts.push(...drift);
  sheet.glints.push(...glint);
  sheet.opacities.push(opacity);
}

function addStar(
  sheet: Sheet,
  place: readonly [number, number, number],
  drift: Four,
  star: { size: number; waist: number; angle: number; rate: number },
): void {
  const { size, waist, angle, rate } = star;
  const first = sheet.opacities.length;
  for (let point = 0; point < STAR_POINTS; point++) {
    const isTip = point % 2 === 0;
    const turn = (point / STAR_POINTS) * Math.PI * 2;
    const reach = size * (isTip ? 1 : waist);
    const right = Math.cos(turn) * reach * STAR_WIDTH;
    const up = Math.sin(turn) * reach;
    addPoint(sheet, place, drift, [right, up, angle, rate], isTip ? 0 : 1);
    const next = (point + 1) % STAR_POINTS;
    sheet.faces.push(first + STAR_POINTS, first + point, first + next);
  }
  addPoint(sheet, place, drift, [0, 0, angle, rate], 1);
}

function addRibbons(sheet: Sheet): void {
  const { ribbons, ribbon } = KEY_CRYSTALS;
  for (const { turns, from, to, start, width, radius, spin } of ribbons) {
    const first = sheet.opacities.length;
    for (let step = 0; step <= RIBBON_STEPS; step++) {
      const share = step / RIBBON_STEPS;
      const angle = start + turns * Math.PI * 2 * share;
      const swell = Math.max(0, Math.sin(Math.PI * share));
      const half = (width * swell ** 0.7 + 0.0008) / 2;
      const y = THREE.MathUtils.lerp(from, to, share);
      const x = Math.cos(angle) * radius;
      const z = -Math.sin(angle) * radius;
      const drift: Four = [spin, ribbon.rise, start, share];
      const opacity = ribbon.opacity * swell ** 0.8;
      addPoint(sheet, [x, y - half, z], drift, STILL, opacity);
      addPoint(sheet, [x, y + half, z], drift, STILL, opacity);
      if (step === RIBBON_STEPS) continue;
      const at = first + step * 2;
      sheet.faces.push(at, at + 2, at + 3, at, at + 3, at + 1);
    }
  }
}

function addSpecks(sheet: Sheet): void {
  const { specks } = KEY_CRYSTALS;
  for (let index = 0; index < specks.count; index++) {
    const first = sheet.opacities.length;
    const angle = index * GOLDEN_TURN;
    const radius = spread(index, specks.radius);
    const size = spread(index + 3, specks.size);
    const rate = spread(index, specks.rate);
    const [low, high] = specks.height;
    const rise = (index * HEIGHT_SHARE + 0.1) % 1;
    const y = THREE.MathUtils.lerp(low, high, rise);
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    const drift: Four = [specks.spin, specks.rise, angle, index / specks.count];
    for (const [px, py, pz] of SPECK_POINTS) {
      const place = [x + px * size, y + py * size, z + pz * size] as const;
      addPoint(sheet, place, drift, [0, 0, angle, rate], 1);
    }
    for (let side = 1; side <= 4; side++) {
      const next = (side % 4) + 1;
      sheet.faces.push(first, first + side, first + next);
      sheet.faces.push(first + 5, first + next, first + side);
    }
    addStar(sheet, [x, y, z], drift, {
      size: size * specks.reach,
      waist: specks.waist,
      angle,
      rate,
    });
  }
}

function addBurst(sheet: Sheet): void {
  const { count, size, waist } = KEY_CRYSTALS.burst;
  for (let index = 0; index < count; index++) {
    const y = 1 - (2 * (index + 0.5)) / count;
    const flat = Math.sqrt(1 - y * y);
    const angle = index * GOLDEN_TURN;
    const place = [Math.cos(angle) * flat, y, Math.sin(angle) * flat] as const;
    addStar(sheet, place, [0, 0, angle, index / count], {
      size: spread(index, size),
      waist,
      angle,
      rate: BURST_RATE,
    });
  }
}

export function crystalDrift(count: number): THREE.InstancedBufferGeometry {
  const sheet: Sheet = {
    places: [],
    drifts: [],
    glints: [],
    opacities: [],
    faces: [],
  };
  addRibbons(sheet);
  addSpecks(sheet);
  addBurst(sheet);
  const geometry = new THREE.InstancedBufferGeometry();
  const set = (name: string, values: number[], size: number): void => {
    geometry.setAttribute(name, new THREE.Float32BufferAttribute(values, size));
  };
  set('position', sheet.places, 3);
  set('aDrift', sheet.drifts, 4);
  set('aGlint', sheet.glints, 4);
  set('aOpacity', sheet.opacities, 1);
  geometry.setIndex(sheet.faces);
  geometry.instanceCount = count;
  return geometry;
}
