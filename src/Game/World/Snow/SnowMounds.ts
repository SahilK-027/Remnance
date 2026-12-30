import * as THREE from 'three';
import { TERRAIN } from '../../../Config/terrain';
import { SNOW_MOUNDS } from '../../../Config/trails';

export default class SnowMounds {
  private readonly heights: Uint8Array;

  public readonly slopes: Uint8Array; // along x and z, level at 128, two texels per stored height

  public constructor(buffer: ArrayBuffer) {
    this.heights = new Uint8Array(buffer);
    this.slopes = SnowMounds.widen(this.createSlopes());
  }

  private createSlopes(): Uint8Array {
    const { size } = SNOW_MOUNDS;
    const slopes = new Uint8Array(size * size * 2).fill(128);
    for (let row = 2; row < size - 2; row++) {
      for (let column = 2; column < size - 2; column++) {
        const texel = row * size + column;
        slopes[texel * 2] = this.slopeAt(texel, 1);
        slopes[texel * 2 + 1] = this.slopeAt(texel, size);
      }
    }
    return slopes;
  }

  private slopeAt(texel: number, step: number): number {
    const { size, heightSteps, steepest } = SNOW_MOUNDS;
    const between = (reach: number): number =>
      (this.heights[texel + reach] ?? 0) - (this.heights[texel - reach] ?? 0);
    const metre = (TERRAIN.width / size) * heightSteps;
    const rise = (8 * between(step) - between(2 * step)) / (12 * metre);
    return Math.round(127.5 + 127.5 * Math.tanh(rise / steepest));
  }

  private static widen(slopes: Uint8Array): Uint8Array {
    const { size } = SNOW_MOUNDS;
    const wide = new Uint8Array(size * size * 8);
    const last = size - 1;
    for (let row = 0; row < size * 2; row++) {
      const near = row >> 1;
      const far = THREE.MathUtils.clamp(near + (row & 1 ? 1 : -1), 0, last);
      for (let column = 0; column < size * 2; column++) {
        const left = column >> 1;
        const right = THREE.MathUtils.clamp(
          left + (column & 1 ? 1 : -1),
          0,
          last,
        );
        for (let axis = 0; axis < 2; axis++) {
          const at = (z: number, x: number): number =>
            slopes[(z * size + x) * 2 + axis] ?? 0;
          wide[(row * size * 2 + column) * 2 + axis] = Math.round(
            (9 * at(near, left) +
              3 * (at(near, right) + at(far, left)) +
              at(far, right)) /
              16,
          );
        }
      }
    }
    return wide;
  }
}
