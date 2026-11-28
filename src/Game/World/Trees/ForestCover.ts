import * as THREE from 'three';

export default class ForestCover {
  private static readonly HEADER_WORDS = 4; // version, width, height, channels
  private static readonly VERSION = 1;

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
}
