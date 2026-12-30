import * as THREE from 'three';
import { VILLAGES } from '../../../Config/villages';
import { seededRandom } from '../../Utils/random';

interface Sheet {
  readonly places: number[];
  readonly colors: number[]; // rgb and opacity
  readonly drifts: number[]; // turn per second, rise in m, phase
  readonly faces: number[];
}

type Rgb = readonly [number, number, number];

const RIBBON_STEPS = 72;
const HALO_SPOKES = 40;
const HALO_RINGS = 9;
const GOLDEN_TURN = 2.4; // spreads the specks evenly round the crystal
const SPECK_SEED = 3;
const SPECK_LENGTH = 1.6; // of its width
const SPECK_POINTS = [
  [0, SPECK_LENGTH, 0],
  [1, 0, 0],
  [0, 0, -1],
  [-1, 0, 0],
  [0, 0, 1],
  [0, -SPECK_LENGTH, 0],
] as const;

function toGeometry(sheet: Sheet): THREE.BufferGeometry {
  const { places, colors, drifts, faces } = sheet;
  const geometry = new THREE.BufferGeometry();
  const set = (name: string, values: number[], size: number): void => {
    geometry.setAttribute(name, new THREE.Float32BufferAttribute(values, size));
  };
  set('position', places, 3);
  set('color', colors, 4);
  if (drifts.length > 0) set('aDrift', drifts, 3);
  geometry.setIndex(faces);
  return geometry;
}

function addRibbons(sheet: Sheet): void {
  const { ribbons, ribbon } = VILLAGES.crystal;
  const { places, colors, drifts, faces } = sheet;
  for (const { turns, from, to, start, width, spin } of ribbons) {
    const first = places.length / 3;
    for (let i = 0; i <= RIBBON_STEPS; i++) {
      const share = i / RIBBON_STEPS;
      const angle = start + turns * Math.PI * 2 * share;
      const radius = ribbon.radius - 0.03 * Math.sin(share * 5);
      const swell = Math.max(0, Math.sin(Math.PI * share));
      const half = (width * swell ** 0.7 + 0.001) / 2;
      const y = THREE.MathUtils.lerp(from, to, share);
      const x = radius * Math.cos(angle);
      const z = -radius * Math.sin(angle);
      places.push(x, y - half, z, x, y + half, z);
      for (let side = 0; side < 2; side++) {
        colors.push(...ribbon.color, ribbon.opacity * swell ** 0.8);
        drifts.push(spin, ribbon.rise, start);
      }
      if (i === RIBBON_STEPS) continue;
      const at = first + i * 2;
      faces.push(at, at + 2, at + 3, at, at + 3, at + 1);
    }
  }
}

function addSpecks(sheet: Sheet): void {
  const { specks } = VILLAGES.crystal;
  const { places, colors, drifts, faces } = sheet;
  const random = seededRandom(SPECK_SEED);
  const between = ([from, to]: readonly [number, number]): number =>
    from + (to - from) * random();
  for (let i = 0; i < specks.count; i++) {
    const first = places.length / 3;
    const angle = i * GOLDEN_TURN;
    const radius = between(specks.radius);
    const y = between([-specks.height, specks.height]);
    const size = between(specks.size);
    for (const [px, py, pz] of SPECK_POINTS) {
      places.push(
        radius * Math.cos(angle) + px * size,
        y + py * size,
        radius * Math.sin(angle) + pz * size,
      );
      colors.push(...specks.color, 1);
      drifts.push(specks.spin, specks.rise, angle);
    }
    for (let side = 1; side <= 4; side++) {
      const next = (side % 4) + 1;
      faces.push(first, first + side, first + next);
      faces.push(first + 5, first + next, first + side);
    }
  }
}

/** Ribbons and specks that circle the crystal, drawn in one go. */
export function crystalDrift(): THREE.BufferGeometry {
  const sheet: Sheet = { places: [], colors: [], drifts: [], faces: [] };
  addRibbons(sheet);
  addSpecks(sheet);
  const geometry = toGeometry(sheet);
  geometry.computeBoundingSphere();
  return geometry;
}

/** A soft card with an uneven rim that faces the camera, never a plain circle. */
export function crystalHalo(): THREE.BufferGeometry {
  const { halo } = VILLAGES.crystal;
  const color: Rgb = halo.color;
  const sheet: Sheet = { places: [], colors: [], drifts: [], faces: [] };
  for (let ring = 0; ring <= HALO_RINGS; ring++) {
    const out = ring / HALO_RINGS;
    const alpha = (1 - out) ** 2 * (1 + 0.5 * out);
    for (let i = 0; i < HALO_SPOKES; i++) {
      const angle = (i / HALO_SPOKES) * Math.PI * 2;
      const rim =
        1 +
        0.13 * Math.sin(3 * angle + 1) +
        0.09 * Math.sin(5 * angle + 2.3) +
        0.05 * Math.sin(9 * angle);
      sheet.places.push(
        Math.cos(angle) * halo.halfWidth * rim * out,
        Math.sin(angle) * halo.halfHeight * rim * out,
        0,
      );
      sheet.colors.push(...color, alpha);
      if (ring === HALO_RINGS) continue;
      const next = (i + 1) % HALO_SPOKES;
      const at = ring * HALO_SPOKES;
      const above = at + HALO_SPOKES;
      sheet.faces.push(at + i, at + next, above + next);
      sheet.faces.push(at + i, above + next, above + i);
    }
  }
  return toGeometry(sheet);
}
