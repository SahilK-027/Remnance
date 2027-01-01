import * as THREE from 'three';
import { TERRAIN } from '../../../Config/terrain';
import type HeightField from './HeightField';
import TerrainTile from './TerrainTile';

export default class Terrain {
  private static readonly REBUILDS_PER_FRAME = 2; // finest first, so the player's tile is never late

  private readonly tiles: TerrainTile[];
  private readonly mirrorTiles: TerrainTile[]; // whole map at one step for the water mirror
  private readonly material: THREE.Material;
  private readonly tints: Map<number, THREE.MeshBasicMaterial>;
  private readonly fullTiles: Set<number>; // tile ids (row * tilesPerAxis + col) at step 1
  private readonly pending: Map<number, number>; // tile id to the step it still needs
  private lodKey: number;
  private lodCol: number;
  private lodRow: number;

  public readonly group: THREE.Group;
  public readonly mirrorGroup: THREE.Group;

  public constructor(heightField: HeightField, material: THREE.Material) {
    const { tilesPerAxis, segments, lod } = TERRAIN;
    const span = segments / tilesPerAxis;
    const coarsest = lod.steps[lod.steps.length - 1] ?? 1;

    this.material = material;
    this.fullTiles = new Set();
    this.tints = new Map();
    this.pending = new Map();
    this.lodKey = -1;
    this.lodCol = -1;
    this.lodRow = -1;
    this.group = new THREE.Group();
    this.tiles = [];
    this.mirrorTiles = [];
    this.mirrorGroup = new THREE.Group();

    for (let row = 0; row < tilesPerAxis; row++) {
      for (let col = 0; col < tilesPerAxis; col++) {
        const bounds = { col0: col * span, row0: row * span, span };
        const tile = new TerrainTile(
          heightField,
          bounds,
          this.material,
          coarsest,
          lod.skirtDepth,
        );
        this.tiles.push(tile);
        this.group.add(tile.mesh);
      }
    }
    this.setMirrorTiles(heightField);
  }

  public setDebugTint(enabled: boolean): void {
    for (const tile of this.tiles) {
      tile.mesh.material = enabled ? this.tintFor(tile.step) : this.material;
    }
  }

  public update(position: THREE.Vector3): void {
    const col = this.tileIndex(position.x, TERRAIN.width);
    const row = this.tileIndex(position.z, TERRAIN.depth);
    const mask = this.updateFullTiles(position, col, row);
    const key = (row * TERRAIN.tilesPerAxis + col) * 512 + mask;
    if (key !== this.lodKey) {
      this.lodKey = key;
      this.queueSteps(col, row);
    }
    this.rebuildPending();
  }

  public destroy(): void {
    for (const tile of this.tiles) tile.destroy();
    for (const tile of this.mirrorTiles) tile.destroy();
    for (const tint of this.tints.values()) tint.dispose();
  }

  private setMirrorTiles(heightField: HeightField): void {
    const { segments, lod } = TERRAIN;
    const span = segments / lod.reflectionTilesPerAxis;
    for (let row0 = 0; row0 < segments; row0 += span) {
      for (let col0 = 0; col0 < segments; col0 += span) {
        const tile = new TerrainTile(
          heightField,
          { col0, row0, span },
          this.material,
          lod.reflectionStep,
          0,
        );
        tile.mesh.receiveShadow = false;
        this.mirrorTiles.push(tile);
        this.mirrorGroup.add(tile.mesh);
      }
    }
  }

  private tintFor(step: number): THREE.MeshBasicMaterial {
    let tint = this.tints.get(step);
    if (!tint) {
      tint = new THREE.MeshBasicMaterial({
        color: new THREE.Color().setHSL(Math.log2(step) / 5, 0.7, 0.5),
        fog: false,
      });
      this.tints.set(step, tint);
    }
    return tint;
  }

  private tileIndex(world: number, size: number): number {
    const index = Math.floor((world / size + 0.5) * TERRAIN.tilesPerAxis);
    return THREE.MathUtils.clamp(index, 0, TERRAIN.tilesPerAxis - 1);
  }

  private updateFullTiles(
    position: THREE.Vector3,
    col: number,
    row: number,
  ): number {
    const { tilesPerAxis: count, lod, width, depth } = TERRAIN;
    let mask = 0;

    for (let rowOffset = -1; rowOffset <= 1; rowOffset++) {
      for (let colOffset = -1; colOffset <= 1; colOffset++) {
        const neighbourCol = col + colOffset;
        const neighbourRow = row + rowOffset;
        if (
          (colOffset === 0 && rowOffset === 0) ||
          neighbourCol < 0 ||
          neighbourCol >= count ||
          neighbourRow < 0 ||
          neighbourRow >= count
        )
          continue;

        const limit = this.fullTiles.has(neighbourRow * count + neighbourCol)
          ? lod.edgeBand + lod.edgeHysteresis
          : lod.edgeBand;
        const nearX = Math.max(
          (neighbourCol / count - 0.5) * width - position.x,
          0,
          position.x - ((neighbourCol + 1) / count - 0.5) * width,
        );
        const nearZ = Math.max(
          (neighbourRow / count - 0.5) * depth - position.z,
          0,
          position.z - ((neighbourRow + 1) / count - 0.5) * depth,
        );
        if (Math.hypot(nearX, nearZ) < limit)
          mask |= 1 << ((rowOffset + 1) * 3 + colOffset + 1);
      }
    }

    this.fullTiles.clear();
    this.fullTiles.add(row * count + col);
    for (let bit = 0; bit < 9; bit++) {
      if (mask & (1 << bit)) {
        this.fullTiles.add(
          (row + Math.floor(bit / 3) - 1) * count + col + (bit % 3) - 1,
        );
      }
    }
    return mask;
  }

  private queueSteps(col: number, row: number): void {
    const { tilesPerAxis: count, lod } = TERRAIN;
    const coarsestIndex = lod.steps.length - 1;
    const radius = coarsestIndex + 3;
    const jumped =
      this.lodCol < 0 ||
      Math.abs(col - this.lodCol) > radius ||
      Math.abs(row - this.lodRow) > radius;
    this.lodCol = col;
    this.lodRow = row;

    const firstCol = jumped ? 0 : Math.max(0, col - radius);
    const lastCol = jumped ? count - 1 : Math.min(count - 1, col + radius);
    const firstRow = jumped ? 0 : Math.max(0, row - radius);
    const lastRow = jumped ? count - 1 : Math.min(count - 1, row + radius);

    for (let tileRow = firstRow; tileRow <= lastRow; tileRow++) {
      for (let tileCol = firstCol; tileCol <= lastCol; tileCol++) {
        const id = tileRow * count + tileCol;
        const step =
          lod.steps[
            Math.min(this.ringsToFull(tileCol, tileRow), coarsestIndex)
          ] ?? 1;
        if (this.tiles[id]?.step === step) this.pending.delete(id);
        else this.pending.set(id, step);
      }
    }
    if (jumped) this.rebuildPending(Number.POSITIVE_INFINITY);
  }

  private rebuildPending(budget = Terrain.REBUILDS_PER_FRAME): void {
    for (
      let rebuilt = 0;
      rebuilt < budget && this.pending.size > 0;
      rebuilt++
    ) {
      let nextId = -1;
      let nextStep = Number.POSITIVE_INFINITY;
      for (const [id, step] of this.pending) {
        if (step < nextStep) {
          nextId = id;
          nextStep = step;
        }
      }
      this.pending.delete(nextId);
      this.setTileStep(nextId, nextStep);
    }
  }

  private setTileStep(id: number, step: number): void {
    const tile = this.tiles[id];
    if (!tile) return;
    const tinted = tile.mesh.material !== this.material;
    tile.setStep(step);
    if (tinted) tile.mesh.material = this.tintFor(step);
  }

  private ringsToFull(col: number, row: number): number {
    const count = TERRAIN.tilesPerAxis;
    let nearest = Number.POSITIVE_INFINITY;
    for (const id of this.fullTiles) {
      const rings =
        Math.abs(col - (id % count)) + Math.abs(row - Math.floor(id / count));
      nearest = Math.min(nearest, rings);
    }
    return nearest;
  }
}
