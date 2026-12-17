import * as THREE from 'three';
import { TERRAIN } from '../../../Config/terrain';
import { WATER } from '../../../Config/water';
import type { RayHit } from '../../../Types/physics';

export default class HeightField {
  private static readonly MARCH_STEP = 1; // m, short enough not to skip a 2 to 4 m cliff lip
  private static readonly BISECT_STEPS = 8;
  private static readonly NORMAL_OFFSET = 0.5; // m, sample spacing for the hit normal

  private readonly vertices: Float32Array;
  private readonly gradient: { x: number; z: number };

  public readonly size: number;

  public constructor(buffer: ArrayBuffer) {
    this.size = TERRAIN.segments + 1;
    this.gradient = { x: 0, z: 0 };
    this.vertices = this.buildVertices(new Float32Array(buffer));
  }

  public get vertexHeights(): Float32Array {
    return this.vertices;
  }

  public vertex(col: number, row: number): number {
    return this.vertices[row * this.size + col] ?? 0;
  }

  public getHeight(x: number, z: number): number {
    const { segments, width, depth } = TERRAIN;
    const gridCol = (x / width + 0.5) * segments;
    const gridRow = (z / depth + 0.5) * segments;
    const col = THREE.MathUtils.clamp(Math.floor(gridCol), 0, segments - 1);
    const row = THREE.MathUtils.clamp(Math.floor(gridRow), 0, segments - 1);
    const alongCol = THREE.MathUtils.clamp(gridCol - col, 0, 1);
    const alongRow = THREE.MathUtils.clamp(gridRow - row, 0, 1);

    const topLeft = this.vertex(col, row);
    const topRight = this.vertex(col + 1, row);
    const bottomLeft = this.vertex(col, row + 1);
    const bottomRight = this.vertex(col + 1, row + 1);

    if (alongCol + alongRow <= 1) {
      return (
        topLeft +
        (topRight - topLeft) * alongCol +
        (bottomLeft - topLeft) * alongRow
      );
    }
    return (
      bottomRight +
      (topRight - bottomRight) * (1 - alongRow) +
      (bottomLeft - bottomRight) * (1 - alongCol)
    );
  }

  public getGradient(
    x: number,
    z: number,
    offset: number,
    gradient: { x: number; z: number },
  ): void {
    gradient.x = this.getHeight(x + offset, z) - this.getHeight(x - offset, z);
    gradient.z = this.getHeight(x, z + offset) - this.getHeight(x, z - offset);
  }

  public isRockSlope(x: number, z: number): boolean {
    const cellSize = TERRAIN.width / TERRAIN.segments;
    this.getGradient(x, z, cellSize, this.gradient);
    const rise = Math.hypot(this.gradient.x, this.gradient.z) / (2 * cellSize);
    const steepness = 1 - 1 / Math.sqrt(1 + rise * rise);
    return steepness > (TERRAIN.rockSlopeStart + TERRAIN.rockSlopeEnd) * 0.5;
  }

  public isCliff(x: number, z: number): boolean {
    const aboveWater = this.getHeight(x, z) - WATER.level;
    return (
      aboveWater >
        Math.max(TERRAIN.material.shoreRockCut, TERRAIN.beachSandHeight) &&
      this.isRockSlope(x, z)
    );
  }

  public raymarch(
    origin: THREE.Vector3,
    direction: THREE.Vector3,
    maxDistance: number,
    result: RayHit,
  ): RayHit {
    result.hit = false;
    result.distance = 0;
    result.colliderHandle = null;
    if (this.heightAbove(origin, direction, 0) <= 0) return result;

    let previous = 0;
    for (let distance = 0; distance < maxDistance; ) {
      distance = Math.min(distance + HeightField.MARCH_STEP, maxDistance);
      if (this.heightAbove(origin, direction, distance) <= 0) {
        this.writeHit(origin, direction, previous, distance, result);
        return result;
      }
      previous = distance;
    }
    return result;
  }

  private heightAbove(
    origin: THREE.Vector3,
    direction: THREE.Vector3,
    distance: number,
  ): number {
    const x = origin.x + direction.x * distance;
    const z = origin.z + direction.z * distance;
    return origin.y + direction.y * distance - this.getHeight(x, z);
  }

  private writeHit(
    origin: THREE.Vector3,
    direction: THREE.Vector3,
    above: number,
    below: number,
    result: RayHit,
  ): void {
    for (let i = 0; i < HeightField.BISECT_STEPS; i++) {
      const middle = (above + below) / 2;
      if (this.heightAbove(origin, direction, middle) > 0) above = middle;
      else below = middle;
    }

    const distance = (above + below) / 2;
    const offset = HeightField.NORMAL_OFFSET;
    result.hit = true;
    result.distance = distance;
    result.point.copy(origin).addScaledVector(direction, distance);
    const { x, z } = result.point;
    const slopeX =
      this.getHeight(x + offset, z) - this.getHeight(x - offset, z);
    const slopeZ =
      this.getHeight(x, z + offset) - this.getHeight(x, z - offset);
    result.normal
      .set(-slopeX / (2 * offset), 1, -slopeZ / (2 * offset))
      .normalize();
  }

  private buildVertices(heights: Float32Array): Float32Array {
    const { resolution, segments } = TERRAIN;
    if (heights.length !== resolution * resolution) {
      throw new Error(`Height field has ${String(heights.length)} samples`);
    }

    const vertices = new Float32Array(this.size * this.size);
    const scale = (resolution - 1) / segments;
    for (let row = 0; row < this.size; row++) {
      for (let col = 0; col < this.size; col++) {
        vertices[row * this.size + col] = this.sample(
          heights,
          col * scale,
          row * scale,
        );
      }
    }
    return vertices;
  }

  private sample(heights: Float32Array, col: number, row: number): number {
    const resolution = TERRAIN.resolution;
    const leftCol = THREE.MathUtils.clamp(Math.floor(col), 0, resolution - 2);
    const topRow = THREE.MathUtils.clamp(Math.floor(row), 0, resolution - 2);
    const alongCol = col - leftCol;
    const alongRow = row - topRow;
    const topLeftIndex = topRow * resolution + leftCol;

    const topLeft = heights[topLeftIndex] ?? 0;
    const topRight = heights[topLeftIndex + 1] ?? 0;
    const bottomLeft = heights[topLeftIndex + resolution] ?? 0;
    const bottomRight = heights[topLeftIndex + resolution + 1] ?? 0;
    const top = topLeft * (1 - alongCol) + topRight * alongCol;
    const bottom = bottomLeft * (1 - alongCol) + bottomRight * alongCol;
    return top * (1 - alongRow) + bottom * alongRow;
  }
}
