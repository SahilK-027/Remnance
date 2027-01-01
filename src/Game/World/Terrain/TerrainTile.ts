import * as THREE from 'three';
import { LAYERS } from '../../../Config/layers';
import { TERRAIN } from '../../../Config/terrain';
import type { TileBounds } from '../../../Types/terrain';
import type HeightField from './HeightField';

export default class TerrainTile {
  private readonly heightField: HeightField;
  private readonly bounds: TileBounds;
  private readonly skirtDepth: number; // 0 leaves the skirts out

  public readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.Material>;
  public step: number;

  public constructor(
    heightField: HeightField,
    bounds: TileBounds,
    material: THREE.Material,
    step: number,
    skirtDepth: number,
  ) {
    this.heightField = heightField;
    this.bounds = bounds;
    this.skirtDepth = skirtDepth;
    this.step = step;
    this.mesh = new THREE.Mesh(this.build(step), material);
    this.mesh.receiveShadow = true;
    this.mesh.layers.enable(LAYERS.groundProbe);
  }

  public setStep(step: number): void {
    if (step === this.step) return;
    const oldGeometry = this.mesh.geometry;
    this.step = step;
    this.mesh.geometry = this.build(step);
    oldGeometry.dispose();
  }

  public destroy(): void {
    this.mesh.geometry.dispose();
  }

  private build(step: number): THREE.BufferGeometry {
    const { segments } = TERRAIN;
    const { col0, row0, span } = this.bounds;
    const apronCol = Math.max(0, col0 - step);
    const apronRow = Math.max(0, row0 - step);
    const apronCols =
      (Math.min(segments, col0 + span + step) - apronCol) / step + 1;
    const apronRows =
      (Math.min(segments, row0 + span + step) - apronRow) / step + 1;
    const apron = this.buildApron(
      apronCol,
      apronRow,
      apronCols,
      apronRows,
      step,
    );

    const side = span / step + 1;
    const colOffset = (col0 - apronCol) / step;
    const rowOffset = (row0 - apronRow) / step;
    const surfaceCount = side * side;
    const skirtCount = this.skirtDepth > 0 ? 4 : 0;
    const vertexCount = surfaceCount + skirtCount * side;
    const positions = new Float32Array(vertexCount * 3);
    const normals = new Float32Array(vertexCount * 3);
    const uvs = new Float32Array(vertexCount * 2);

    for (let row = 0; row < side; row++) {
      for (let col = 0; col < side; col++) {
        const vertex = row * side + col;
        const apronStart =
          ((rowOffset + row) * apronCols + colOffset + col) * 3;
        positions.set(
          apron.positions.subarray(apronStart, apronStart + 3),
          vertex * 3,
        );
        normals.set(
          apron.normals.subarray(apronStart, apronStart + 3),
          vertex * 3,
        );
        uvs[vertex * 2] = (col0 + col * step) / segments;
        uvs[vertex * 2 + 1] = (row0 + row * step) / segments;
      }
    }

    const indices = new Uint32Array(
      (side - 1) * (side - 1) * 6 + skirtCount * (side - 1) * 12,
    );
    let indexCount = this.writeGrid(indices, side, side);
    const edges = [
      (along: number) => along,
      (along: number) => (side - 1) * side + along,
      (along: number) => along * side,
      (along: number) => along * side + side - 1,
    ];
    let skirtStart = surfaceCount;
    for (const edgeVertex of edges.slice(0, skirtCount)) {
      for (let along = 0; along < side; along++) {
        const top = edgeVertex(along);
        const bottom = skirtStart + along;
        positions[bottom * 3] = positions[top * 3] ?? 0;
        positions[bottom * 3 + 1] =
          (positions[top * 3 + 1] ?? 0) - this.skirtDepth;
        positions[bottom * 3 + 2] = positions[top * 3 + 2] ?? 0;
        normals.copyWithin(bottom * 3, top * 3, top * 3 + 3);
        uvs.copyWithin(bottom * 2, top * 2, top * 2 + 2);
      }
      for (let along = 0; along < side - 1; along++) {
        const topLeft = edgeVertex(along);
        const topRight = edgeVertex(along + 1);
        const bottomLeft = skirtStart + along;
        const bottomRight = bottomLeft + 1;
        indexCount = this.writeQuad(
          indices,
          indexCount,
          topLeft,
          topRight,
          bottomLeft,
          bottomRight,
        );
        indexCount = this.writeQuad(
          indices,
          indexCount,
          topRight,
          topLeft,
          bottomRight,
          bottomLeft,
        );
      }
      skirtStart += side;
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
    geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geometry.setIndex(new THREE.BufferAttribute(indices, 1));
    geometry.computeBoundingSphere();
    return geometry;
  }

  private buildApron(
    col0: number,
    row0: number,
    cols: number,
    rows: number,
    step: number,
  ): { positions: Float32Array; normals: Float32Array } {
    const { width, depth, segments } = TERRAIN;
    const positions = new Float32Array(cols * rows * 3);
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const start = (row * cols + col) * 3;
        const gridCol = col0 + col * step;
        const gridRow = row0 + row * step;
        positions[start] = (gridCol / segments - 0.5) * width;
        positions[start + 1] = this.heightField.vertex(gridCol, gridRow);
        positions[start + 2] = (gridRow / segments - 0.5) * depth;
      }
    }

    const normals = new Float32Array(positions.length);
    for (let row = 0; row < rows - 1; row++) {
      for (let col = 0; col < cols - 1; col++) {
        const topLeft = row * cols + col;
        const bottomLeft = topLeft + cols;
        this.addFaceNormal(
          positions,
          normals,
          topLeft,
          bottomLeft,
          topLeft + 1,
        );
        this.addFaceNormal(
          positions,
          normals,
          topLeft + 1,
          bottomLeft,
          bottomLeft + 1,
        );
      }
    }
    for (let start = 0; start < normals.length; start += 3) {
      const normalX = normals[start] ?? 0;
      const normalY = normals[start + 1] ?? 0;
      const normalZ = normals[start + 2] ?? 0;
      const length = Math.hypot(normalX, normalY, normalZ) || 1;
      normals[start] = normalX / length;
      normals[start + 1] = normalY / length;
      normals[start + 2] = normalZ / length;
    }
    return { positions, normals };
  }

  private addFaceNormal(
    positions: Float32Array,
    normals: Float32Array,
    first: number,
    second: number,
    third: number,
  ): void {
    const secondX = positions[second * 3] ?? 0;
    const secondY = positions[second * 3 + 1] ?? 0;
    const secondZ = positions[second * 3 + 2] ?? 0;
    const toThirdX = (positions[third * 3] ?? 0) - secondX;
    const toThirdY = (positions[third * 3 + 1] ?? 0) - secondY;
    const toThirdZ = (positions[third * 3 + 2] ?? 0) - secondZ;
    const toFirstX = (positions[first * 3] ?? 0) - secondX;
    const toFirstY = (positions[first * 3 + 1] ?? 0) - secondY;
    const toFirstZ = (positions[first * 3 + 2] ?? 0) - secondZ;
    const normalX = toThirdY * toFirstZ - toThirdZ * toFirstY;
    const normalY = toThirdZ * toFirstX - toThirdX * toFirstZ;
    const normalZ = toThirdX * toFirstY - toThirdY * toFirstX;

    this.addNormal(normals, first, normalX, normalY, normalZ);
    this.addNormal(normals, second, normalX, normalY, normalZ);
    this.addNormal(normals, third, normalX, normalY, normalZ);
  }

  private addNormal(
    normals: Float32Array,
    vertex: number,
    x: number,
    y: number,
    z: number,
  ): void {
    const start = vertex * 3;
    normals[start] = (normals[start] ?? 0) + x;
    normals[start + 1] = (normals[start + 1] ?? 0) + y;
    normals[start + 2] = (normals[start + 2] ?? 0) + z;
  }

  private writeGrid(indices: Uint32Array, cols: number, rows: number): number {
    let indexCount = 0;
    for (let row = 0; row < rows - 1; row++) {
      for (let col = 0; col < cols - 1; col++) {
        const topLeft = row * cols + col;
        const bottomLeft = topLeft + cols;
        indexCount = this.writeQuad(
          indices,
          indexCount,
          topLeft,
          topLeft + 1,
          bottomLeft,
          bottomLeft + 1,
        );
      }
    }
    return indexCount;
  }

  private writeQuad(
    indices: Uint32Array,
    start: number,
    topLeft: number,
    topRight: number,
    bottomLeft: number,
    bottomRight: number,
  ): number {
    indices[start] = topLeft;
    indices[start + 1] = bottomLeft;
    indices[start + 2] = topRight;
    indices[start + 3] = topRight;
    indices[start + 4] = bottomLeft;
    indices[start + 5] = bottomRight;
    return start + 6;
  }
}
