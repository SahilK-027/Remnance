import * as THREE from 'three';
import { WATER } from '../../../Config/water';

export default class SeaMap {
  public readonly texture: THREE.DataTexture;
  public readonly cliffs: Uint8Array;

  public constructor(buffer: ArrayBuffer) {
    const texels = WATER.sea.mapSize ** 2;
    const distances = new Int16Array(buffer, 0, texels);
    this.cliffs = new Uint8Array(buffer, texels * 2, texels);
    const rooms = new Uint8Array(buffer, texels * 3, texels);
    this.texture = SeaMap.createTexture(distances, this.cliffs, rooms);
  }

  public destroy(): void {
    this.texture.dispose();
  }

  private static createTexture(
    distances: Int16Array,
    cliffs: Uint8Array,
    rooms: Uint8Array,
  ): THREE.DataTexture {
    const { mapSize, mapSteps } = WATER.sea;
    const data = new Uint16Array(distances.length * 4);
    for (let i = 0; i < distances.length; i++) {
      data[i * 4] = THREE.DataUtils.toHalfFloat(
        (distances[i] ?? 0) / mapSteps.distance,
      );
      data[i * 4 + 1] = THREE.DataUtils.toHalfFloat(
        (cliffs[i] ?? 0) / mapSteps.cliff,
      );
      data[i * 4 + 2] = THREE.DataUtils.toHalfFloat(
        (rooms[i] ?? 0) / mapSteps.room,
      );
    }
    const texture = new THREE.DataTexture(
      data,
      mapSize,
      mapSize,
      THREE.RGBAFormat,
      THREE.HalfFloatType,
    );
    texture.minFilter = THREE.LinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.needsUpdate = true;
    return texture;
  }
}
