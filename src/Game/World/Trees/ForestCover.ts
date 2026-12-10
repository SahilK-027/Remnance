import * as THREE from 'three';
import { TERRAIN } from '../../../Config/terrain';

export default class ForestCover {
  private static readonly HEADER_WORDS = 4; // version, width, height, channels
  private static readonly VERSION = 1;
  private static readonly CANOPY_CHANNEL = 0;
  private static readonly DEEP_CHANNEL = 2;
  private static readonly CHANNELS = 4;

  public readonly size: number; // cells across the island
  public readonly data: Uint8Array; // rgba: canopy, tree proximity, deep forest, ground height
  public readonly texture: THREE.DataTexture;

  public constructor(buffer: ArrayBuffer) {
    const [version, width = 0, height = 0, channels] = new Uint32Array(
      buffer,
      0,
      ForestCover.HEADER_WORDS,
    );
    if (version !== ForestCover.VERSION || width !== height || channels !== 4) {
      throw new Error('Unsupported forest cover file');
    }

    this.size = width;
    this.data = new Uint8Array(buffer, ForestCover.HEADER_WORDS * 4);
    this.texture = ForestCover.createTexture(this.data, this.size);
  }

  public sampleDeep(x: number, z: number): number {
    return this.sample(x, z, ForestCover.DEEP_CHANNEL);
  }

  public sampleCanopy(x: number, z: number): number {
    return this.sample(x, z, ForestCover.CANOPY_CHANNEL);
  }

  public isOpen(x: number, z: number, near: number, deep: number): boolean {
    const size = this.size;
    const col = Math.floor(((x + TERRAIN.width / 2) / TERRAIN.width) * size);
    const row = Math.floor(((z + TERRAIN.width / 2) / TERRAIN.width) * size);
    if (col < 0 || row < 0 || col >= size || row >= size) return false;
    const index = (row * size + col) * ForestCover.CHANNELS;
    return (
      (this.data[index + 1] ?? 0) < near &&
      (this.data[index + ForestCover.DEEP_CHANNEL] ?? 0) < deep
    );
  }

  public destroy(): void {
    this.texture.dispose();
  }

  private static createTexture(
    data: Uint8Array,
    size: number,
  ): THREE.DataTexture {
    const texture = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
    texture.minFilter = THREE.LinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.generateMipmaps = false;
    texture.needsUpdate = true;
    return texture;
  }

  private sample(x: number, z: number, channel: number): number {
    const size = this.size;
    const cell = TERRAIN.width / size;
    const half = TERRAIN.width / 2;
    const gridX = THREE.MathUtils.clamp(
      (x + half) / cell - 0.5,
      0,
      size - 1.001,
    );
    const gridZ = THREE.MathUtils.clamp(
      (z + half) / cell - 0.5,
      0,
      size - 1.001,
    );
    const col = Math.floor(gridX);
    const row = Math.floor(gridZ);
    const alongX = gridX - col;
    const alongZ = gridZ - row;
    const at = (c: number, r: number): number =>
      this.data[(r * size + c) * ForestCover.CHANNELS + channel] ?? 0;
    const top = THREE.MathUtils.lerp(at(col, row), at(col + 1, row), alongX);
    const bottom = THREE.MathUtils.lerp(
      at(col, row + 1),
      at(col + 1, row + 1),
      alongX,
    );
    return THREE.MathUtils.lerp(top, bottom, alongZ) / 255;
  }
}
