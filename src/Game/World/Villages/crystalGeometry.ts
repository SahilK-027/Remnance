import * as THREE from 'three';
import { VILLAGES } from '../../../Config/villages';
import { seededRandom } from '../../Utils/random';

interface Sheet {
  readonly places: number[];
  readonly colors: number[]; // rgb and opacity
  readonly drifts: number[]; // turn per second, rise, phase
  readonly glints: number[]; // reach right and up on screen, phase, rate
  readonly faces: number[];
}

type Rgb = readonly [number, number, number];

const RIBBON_STEPS = 72;
const GOLDEN_TURN = 2.4; // spreads the specks evenly round the crystal
const SPECK_SEED = 3;
const SPECK_LENGTH = 1.6; // of its width
const GLINT_POINTS = 8;
const GLINT_WIDTH = 0.7; // of its height
const GOLDEN_SHARE = 0.618; // spreads the glint rates evenly
const SPECK_POINTS = [
  [0, SPECK_LENGTH, 0],
  [1, 0, 0],
  [0, 0, -1],
  [-1, 0, 0],
  [0, 0, 1],
  [0, -SPECK_LENGTH, 0],
] as const;

function emptySheet(): Sheet {
  return { places: [], colors: [], drifts: [], glints: [], faces: [] };
}

function toGeometry(sheet: Sheet): THREE.BufferGeometry {
  const { places, colors, drifts, glints, faces } = sheet;
  const geometry = new THREE.BufferGeometry();
  const set = (name: string, values: number[], size: number): void => {
    geometry.setAttribute(name, new THREE.Float32BufferAttribute(values, size));
  };
  set('position', places, 3);
  set('color', colors, 4);
  if (drifts.length > 0) set('aDrift', drifts, 3);
  if (glints.length > 0) set('aGlint', glints, 4);
  geometry.setIndex(faces);
  return geometry;
}

function tint(color: Rgb, place: number, share: number): Rgb {
  const { prism } = VILLAGES.crystal;
  const at = place * prism.length;
  const from = prism[Math.floor(at) % prism.length] ?? color;
  const to = prism[(Math.floor(at) + 1) % prism.length] ?? color;
  const mixed = new THREE.Color(...from).lerp(new THREE.Color(...to), at % 1);
  const { r, g, b } = new THREE.Color(...color).lerp(mixed, share);
  return [r, g, b];
}

function addRibbons(sheet: Sheet): void {
  const { ribbons, ribbon } = VILLAGES.crystal;
  const { places, colors, drifts, glints, faces } = sheet;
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
        colors.push(
          ...tint(ribbon.color, share, ribbon.rainbow),
          ribbon.opacity * swell ** 0.8,
        );
        drifts.push(spin, ribbon.rise, start);
        glints.push(0, 0, 0, 0);
      }
      if (i === RIBBON_STEPS) continue;
      const at = first + i * 2;
      faces.push(at, at + 2, at + 3, at, at + 3, at + 1);
    }
  }
}

function addSpecks(sheet: Sheet): void {
  const { specks } = VILLAGES.crystal;
  const { glint } = specks;
  const { places, colors, drifts, glints, faces } = sheet;
  const random = seededRandom(SPECK_SEED);
  const between = ([from, to]: readonly [number, number]): number =>
    from + (to - from) * random();
  for (let i = 0; i < specks.count; i++) {
    const first = places.length / 3;
    const angle = i * GOLDEN_TURN;
    const radius = between(specks.radius);
    const y = between([-specks.height, specks.height]);
    const size = between(specks.size);
    const color = tint(specks.color, i / specks.count, specks.rainbow);
    const rate = THREE.MathUtils.lerp(...glint.rate, (i * GOLDEN_SHARE) % 1);
    for (const [px, py, pz] of SPECK_POINTS) {
      places.push(
        radius * Math.cos(angle) + px * size,
        y + py * size,
        radius * Math.sin(angle) + pz * size,
      );
      colors.push(...color, 1);
      drifts.push(specks.spin, specks.rise, angle);
      glints.push(0, 0, angle, rate);
    }
    for (let side = 1; side <= 4; side++) {
      const next = (side % 4) + 1;
      faces.push(first, first + side, first + next);
      faces.push(first + 5, first + next, first + side);
    }
    const star = places.length / 3;
    for (let point = 0; point <= GLINT_POINTS; point++) {
      const isMiddle = point === GLINT_POINTS;
      const isTip = point % 2 === 0;
      const turn = (point / GLINT_POINTS) * Math.PI * 2;
      const reach = isMiddle
        ? 0
        : size * glint.reach * (isTip ? 1 : glint.waist);
      places.push(radius * Math.cos(angle), y, radius * Math.sin(angle));
      colors.push(...color, isTip && !isMiddle ? 0 : 1);
      drifts.push(specks.spin, specks.rise, angle);
      glints.push(
        Math.cos(turn) * reach * GLINT_WIDTH,
        Math.sin(turn) * reach,
        angle,
        rate,
      );
      if (isMiddle) continue;
      const next = (point + 1) % GLINT_POINTS;
      faces.push(star + GLINT_POINTS, star + point, star + next);
    }
  }
}

export function crystalDrift(): THREE.BufferGeometry {
  const sheet = emptySheet();
  addRibbons(sheet);
  addSpecks(sheet);
  const geometry = toGeometry(sheet);
  geometry.computeBoundingSphere();
  return geometry;
}

export function crystalHalo(): THREE.BufferGeometry {
  const { outline, reach } = VILLAGES.crystal.halo;
  const { halfWidth, top, bottom } = outline;
  const geometry = new THREE.PlaneGeometry(
    (halfWidth + reach) * 2,
    top - bottom + reach * 2,
  );
  geometry.translate(0, (top + bottom) / 2, 0);
  return geometry;
}
