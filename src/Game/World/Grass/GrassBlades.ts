import * as THREE from 'three';
import { GRASS } from '../../../Config/grass';
import type { GrassBladeInputs, GrassChunk } from '../../../Types/grass';
import { seededRandom } from '../../Utils/random';

interface CellRange {
  readonly x0: number;
  readonly x1: number;
  readonly z0: number;
  readonly z1: number;
}

export default class GrassBlades {
  private static readonly LOD_TRIANGLES = 3;

  private readonly random: () => number;
  private readonly levelCount: number;
  private readonly verticesPerBlade: number;
  private readonly trianglesPerBlade: number;
  private readonly bladeHalfWidth: number; // m at the root

  public readonly tileSize: number; // m
  public readonly bladesPerAxis: number;
  public readonly spacing: number; // m between blade cells
  public readonly inputs: GrassBladeInputs;
  public readonly mesh: THREE.BatchedMesh;
  public readonly chunks: GrassChunk[];

  public constructor(
    material: THREE.Material,
    tileSize: number,
    bladesPerAxis: number,
  ) {
    this.random = seededRandom(GRASS.seed);
    this.levelCount = GRASS.blade.levels.length;
    this.verticesPerBlade = this.levelCount * 2 + 1;
    this.trianglesPerBlade = (this.levelCount - 1) * 2 + 1;
    this.tileSize = tileSize;
    this.bladesPerAxis = bladesPerAxis;
    this.spacing = tileSize / bladesPerAxis;
    this.bladeHalfWidth =
      GrassBlades.configSpacing() * GRASS.blade.widthRatio * 0.5;
    const cellCount = this.bladesPerAxis * this.bladesPerAxis;
    this.inputs = {
      centers: new Float32Array(cellCount * 4),
      heights: new Float32Array(cellCount),
    };
    this.mesh = this.createMesh(material);
    this.chunks = this.createChunks();
  }

  public destroy(): void {
    this.mesh.removeFromParent();
    this.mesh.dispose();
  }

  public static configSpacing(): number {
    return GRASS.tileSize / GRASS.bladesPerAxis;
  }

  private createMesh(material: THREE.Material): THREE.BatchedMesh {
    const count = GRASS.chunksPerAxis;
    const bladeCount = this.bladesPerAxis * this.bladesPerAxis;
    const mesh = new THREE.BatchedMesh(
      count * count,
      bladeCount * this.verticesPerBlade,
      bladeCount * (this.trianglesPerBlade + GrassBlades.LOD_TRIANGLES) * 3,
      material,
    );
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    mesh.perObjectFrustumCulled = false;
    mesh.boundingSphere = new THREE.Sphere(
      new THREE.Vector3(),
      this.tileSize * Math.SQRT1_2,
    );
    return mesh;
  }

  private createChunks(): GrassChunk[] {
    const count = GRASS.chunksPerAxis;
    const cells = GRASS.tuft.cells;
    const margin = this.spacing * cells;
    const edge = (i: number): number =>
      i >= count
        ? this.bladesPerAxis
        : Math.round((i * this.bladesPerAxis) / count / cells) * cells;
    const toTile = (cell: number): number =>
      (cell / this.bladesPerAxis - 0.5) * this.tileSize;

    const chunks: GrassChunk[] = [];
    for (let chunkX = 0; chunkX < count; chunkX++) {
      for (let chunkZ = 0; chunkZ < count; chunkZ++) {
        const range = {
          x0: edge(chunkX),
          x1: edge(chunkX + 1),
          z0: edge(chunkZ),
          z1: edge(chunkZ + 1),
        };
        if (range.x1 <= range.x0 || range.z1 <= range.z0) continue;
        chunks.push({
          ...this.addChunk(range),
          cells: range,
          bounds: {
            minX: toTile(range.x0) - margin,
            maxX: toTile(range.x1) + margin,
            minZ: toTile(range.z0) - margin,
            maxZ: toTile(range.z1) + margin,
          },
          cameraDistanceSq: 0,
          useLod: false,
        });
      }
    }
    return chunks;
  }

  private addChunk(
    range: CellRange,
  ): Pick<
    GrassChunk,
    'instance' | 'start' | 'count' | 'lodStart' | 'lodCount'
  > {
    const { geometry, lodIndices } = this.createGeometry(range);
    const count = geometry.getIndex()?.count ?? 0;
    const lodCount = lodIndices.length;
    const geometryId = this.mesh.addGeometry(geometry, -1, count + lodCount);
    geometry.dispose();
    const { vertexStart, indexStart } = this.mesh.getGeometryRangeAt(
      geometryId,
    ) ?? { vertexStart: 0, indexStart: 0 };
    const index = this.mesh.geometry.getIndex();
    if (index) {
      for (let i = 0; i < lodCount; i++) {
        index.setX(indexStart + count + i, vertexStart + (lodIndices[i] ?? 0));
      }
    }
    return {
      instance: this.mesh.addInstance(geometryId),
      start: indexStart,
      count,
      lodStart: indexStart + count,
      lodCount,
    };
  }

  private createGeometry(range: CellRange): {
    geometry: THREE.BufferGeometry;
    lodIndices: Uint32Array;
  } {
    const { blade, tuft } = GRASS;
    const { tileSize } = this;
    const bladeSpacing = GrassBlades.configSpacing();
    const random = this.random;
    const perBlade = this.verticesPerBlade;
    const bladeCount = (range.x1 - range.x0) * (range.z1 - range.z0);
    const centers = new Float32Array(bladeCount * perBlade * 2);
    const tufts = new Float32Array(bladeCount * perBlade * 2);
    const cells = new Float32Array(bladeCount * perBlade * 2);
    const heights = new Float32Array(bladeCount * perBlade);
    const positions = new Float32Array(bladeCount * perBlade * 3);
    const indices = new Uint32Array(bladeCount * this.trianglesPerBlade * 3);
    const lodIndices = new Uint32Array(
      bladeCount * GrassBlades.LOD_TRIANGLES * 3,
    );

    const spacing = this.spacing;
    const block = spacing * tuft.cells;
    const baseSpread = block * tuft.spread;
    const irregular = tuft.irregular;
    let bladeIndex = 0;

    for (let blockX = range.x0; blockX < range.x1; blockX += tuft.cells) {
      const cellsX = Math.min(tuft.cells, range.x1 - blockX);
      for (let blockZ = range.z0; blockZ < range.z1; blockZ += tuft.cells) {
        const cellsZ = Math.min(tuft.cells, range.z1 - blockZ);
        const originX = (blockX / this.bladesPerAxis - 0.5) * tileSize;
        const originZ = (blockZ / this.bladesPerAxis - 0.5) * tileSize;
        const warpX =
          Math.sin(originZ * 1.7 + originX * 0.6) * 0.35 * irregular * block;
        const warpZ =
          Math.cos(originX * 1.9 - originZ * 0.5) * 0.35 * irregular * block;
        const tuftX =
          originX +
          cellsX * spacing * 0.5 +
          (random() - 0.5) * block * (0.5 + 0.7 * irregular) +
          warpX;
        const tuftZ =
          originZ +
          cellsZ * spacing * 0.5 +
          (random() - 0.5) * block * (0.5 + 0.7 * irregular) +
          warpZ;
        const isBig = random() < tuft.bigShare * irregular * 2;
        const spread =
          baseSpread *
          (1 - 0.4 * irregular + random() * 0.9 * irregular) *
          (isBig ? 1.35 : 1);
        const tuftHeight =
          (1 - tuft.heightVariation + random() * tuft.heightVariation * 2) *
          (isBig ? 1.25 : 1);

        for (let cellX = 0; cellX < cellsX; cellX++) {
          for (let cellZ = 0; cellZ < cellsZ; cellZ++) {
            const angle = random() * Math.PI * 2;
            const radius = spread * (0.25 + 0.75 * Math.sqrt(random()));
            const offsetX = Math.cos(angle) * radius;
            const offsetZ = Math.sin(angle) * radius;
            const height =
              bladeSpacing *
              blade.heightRatio *
              tuftHeight *
              (1 - blade.heightRandomness + random() * blade.heightRandomness);
            const gridX = blockX + cellX;
            const gridZ = blockZ + cellZ;
            const firstVertex = bladeIndex * perBlade;

            for (let k = 0; k < perBlade; k++) {
              const vertex = firstVertex + k;
              centers[vertex * 2] = tuftX + offsetX;
              centers[vertex * 2 + 1] = tuftZ + offsetZ;
              tufts[vertex * 2] = offsetX;
              tufts[vertex * 2 + 1] = offsetZ;
              cells[vertex * 2] = gridX;
              cells[vertex * 2 + 1] = gridZ;
              heights[vertex] = height;
            }
            this.writeInputs(
              gridZ * this.bladesPerAxis + gridX,
              tuftX + offsetX,
              tuftZ + offsetZ,
              offsetX,
              offsetZ,
              height,
            );
            this.writeBlade(positions, firstVertex, height);
            this.writeIndices(indices, lodIndices, bladeIndex, firstVertex);
            bladeIndex++;
          }
        }
      }
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('center', new THREE.BufferAttribute(centers, 2));
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('bladeHeight', new THREE.BufferAttribute(heights, 1));
    geometry.setAttribute('tuft', new THREE.BufferAttribute(tufts, 2));
    geometry.setAttribute('bladeCell', new THREE.BufferAttribute(cells, 2));
    geometry.setIndex(new THREE.BufferAttribute(indices, 1));
    return { geometry, lodIndices };
  }

  private writeInputs(
    cell: number,
    centerX: number,
    centerZ: number,
    offsetX: number,
    offsetZ: number,
    height: number,
  ): void {
    const { centers, heights } = this.inputs;
    centers[cell * 4] = centerX;
    centers[cell * 4 + 1] = centerZ;
    centers[cell * 4 + 2] = offsetX;
    centers[cell * 4 + 3] = offsetZ;
    heights[cell] = height;
  }

  private writeBlade(
    positions: Float32Array,
    firstVertex: number,
    height: number,
  ): void {
    const { levels, levelWidths } = GRASS.blade;
    for (let level = 0; level < this.levelCount; level++) {
      const y = height * (levels[level] ?? 0);
      const halfWidth = this.bladeHalfWidth * (levelWidths[level] ?? 0);
      positions.set([-halfWidth, y, 0], (firstVertex + level * 2) * 3);
      positions.set([halfWidth, y, 0], (firstVertex + level * 2 + 1) * 3);
    }
    positions.set(
      [0, height, 0],
      (firstVertex + this.verticesPerBlade - 1) * 3,
    );
  }

  private writeIndices(
    indices: Uint32Array,
    lodIndices: Uint32Array,
    bladeIndex: number,
    firstVertex: number,
  ): void {
    const tip = firstVertex + this.verticesPerBlade - 1;
    let offset = bladeIndex * this.trianglesPerBlade * 3;
    for (let level = 0; level < this.levelCount - 1; level++) {
      const left = firstVertex + level * 2;
      indices.set(
        [left, left + 2, left + 1, left + 1, left + 2, left + 3],
        offset,
      );
      offset += 6;
    }
    const topLeft = firstVertex + (this.levelCount - 1) * 2;
    indices.set([topLeft, tip, topLeft + 1], offset);
    lodIndices.set(
      [
        firstVertex,
        firstVertex + 4,
        firstVertex + 1,
        firstVertex + 1,
        firstVertex + 4,
        firstVertex + 5,
        firstVertex + 4,
        tip,
        firstVertex + 5,
      ],
      bladeIndex * GrassBlades.LOD_TRIANGLES * 3,
    );
  }
}
