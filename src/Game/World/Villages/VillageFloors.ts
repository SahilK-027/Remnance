import * as THREE from 'three';
import { VILLAGES } from '../../../Config/villages';
import type { SpireNavGrid } from '../../../Types/spires';
import type { VillageFloorUniforms, Walker } from '../../../Types/villages';

export default class VillageFloors {
  private static readonly CHANNELS = 3; // red covered by a floor, green a bit for each walker kept out, blue the floor's height over the ground in cm where pets walk
  private static readonly WALKERS = { wild: 1, pet: 2, mount: 4 } as const; // their bits in green
  private static readonly HALF_CELL = 0.5;

  private readonly map: Uint8Array;
  private readonly textures: readonly THREE.DataTexture[];
  private readonly width: number;

  public readonly uniforms: VillageFloorUniforms;

  public constructor(packed: ArrayBuffer) {
    const { cells, cell } = VILLAGES.floors;
    const { sites } = VILLAGES;
    this.map = new Uint8Array(packed);
    if (this.map.length !== sites.length * this.mapBytes)
      throw new Error('The village floors do not match the villages');
    this.width = cells * cell;
    this.textures = Array.from(sites.keys(), (index) =>
      this.createTexture(index),
    );
    const [first] = this.textures;
    if (!first) throw new Error('There are no villages');
    this.uniforms = {
      uFloorMap: { value: first },
      uFloorArea: { value: new THREE.Vector4(0, 0, 1 / this.width, 0) },
    };
  }

  public covers(x: number, z: number): boolean {
    return this.read(x, z, 0) > 0;
  }

  public blocks(x: number, z: number, walker: Walker): boolean {
    return (this.read(x, z, 1) & VillageFloors.WALKERS[walker]) > 0;
  }

  public rise(x: number, z: number): number {
    const { cells, cell } = VILLAGES.floors;
    const { floor } = Math;
    for (const [index, site] of VILLAGES.sites.entries()) {
      const column =
        (x - site.x - site.middle + this.width / 2) / cell -
        VillageFloors.HALF_CELL;
      const row =
        (z - site.z + this.width / 2) / cell - VillageFloors.HALF_CELL;
      if (column < 0 || row < 0 || column >= cells - 1 || row >= cells - 1)
        continue;
      const left = floor(column);
      const near = floor(row);
      const at = (col: number, line: number): number =>
        this.map[this.offset(index, col, line) + 2] ?? 0;
      const { lerp } = THREE.MathUtils;
      return (
        lerp(
          lerp(at(left, near), at(left + 1, near), column - left),
          lerp(at(left, near + 1), at(left + 1, near + 1), column - left),
          row - near,
        ) / 100
      );
    }
    return 0;
  }

  public navCells(grid: SpireNavGrid, walker: Walker): Uint32Array {
    const { cells, cell } = VILLAGES.floors;
    const bit = VillageFloors.WALKERS[walker];
    const blocked = new Set<number>();
    VILLAGES.sites.forEach((site, index) => {
      for (let row = 0; row < cells; row++)
        for (let column = 0; column < cells; column++) {
          const kept = this.map[this.offset(index, column, row) + 1] ?? 0;
          if ((kept & bit) === 0) continue;
          const col = grid.cellIndex(
            site.x + site.middle + this.along(column, cell),
          );
          const line = grid.cellIndex(site.z + this.along(row, cell));
          if (col < 0 || line < 0 || col >= grid.size || line >= grid.size)
            continue;
          blocked.add(line * grid.size + col);
        }
    });
    return new Uint32Array(blocked);
  }

  public update(focus: THREE.Vector3): void {
    const area = this.uniforms.uFloorArea.value;
    const index = VILLAGES.sites.findIndex(
      ({ x, z, middle }) =>
        Math.max(Math.abs(focus.x - x - middle), Math.abs(focus.z - z)) <
        this.width / 2 + VILLAGES.shownWithin / 2,
    );
    const site = VILLAGES.sites[index];
    const texture = this.textures[index];
    area.w = site && texture ? 1 : 0;
    if (!site || !texture) return;
    area.x = site.x + site.middle;
    area.y = site.z;
    this.uniforms.uFloorMap.value = texture;
  }

  public destroy(): void {
    for (const texture of this.textures) texture.dispose();
  }

  private get mapBytes(): number {
    const { cells } = VILLAGES.floors;
    return cells * cells * VillageFloors.CHANNELS;
  }

  private along(index: number, cell: number): number {
    return (index + VillageFloors.HALF_CELL) * cell - this.width / 2;
  }

  private offset(index: number, column: number, row: number): number {
    const { cells } = VILLAGES.floors;
    return (
      index * this.mapBytes + (row * cells + column) * VillageFloors.CHANNELS
    );
  }

  private read(x: number, z: number, channel: number): number {
    const { cells, cell } = VILLAGES.floors;
    for (const [index, site] of VILLAGES.sites.entries()) {
      const column = Math.floor(
        (x - site.x - site.middle + this.width / 2) / cell,
      );
      const row = Math.floor((z - site.z + this.width / 2) / cell);
      if (column < 0 || row < 0 || column >= cells || row >= cells) continue;
      return this.map[this.offset(index, column, row) + channel] ?? 0;
    }
    return 0;
  }

  private createTexture(index: number): THREE.DataTexture {
    const { cells } = VILLAGES.floors;
    const texels = new Uint8Array(cells * cells);
    for (let row = 0; row < cells; row++)
      for (let column = 0; column < cells; column++)
        texels[row * cells + column] =
          this.map[this.offset(index, column, row)] ?? 0;
    const texture = new THREE.DataTexture(
      texels,
      cells,
      cells,
      THREE.RedFormat,
    );
    texture.magFilter = THREE.LinearFilter;
    texture.minFilter = THREE.LinearFilter;
    texture.needsUpdate = true;
    return texture;
  }
}
