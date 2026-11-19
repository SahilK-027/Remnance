import * as THREE from 'three';

/** Owns the game's environment, scene and everything in it. */
export default class World {
  private readonly cube: THREE.Mesh<
    THREE.BoxGeometry,
    THREE.MeshNormalMaterial
  >;

  public readonly scene: THREE.Scene;

  public constructor() {
    this.scene = new THREE.Scene();
    this.cube = new THREE.Mesh(
      new THREE.BoxGeometry(1, 1, 1),
      new THREE.MeshNormalMaterial(),
    );

    this.createWorld();
  }

  public update(delta: number): void {
    this.cube.rotation.x += delta * 0.5;
    this.cube.rotation.y += delta * 0.7;
  }

  public destroy(): void {
    this.cube.geometry.dispose();
    this.cube.material.dispose();
  }

  private createWorld(): void {
    this.scene.add(this.cube);
  }
}
