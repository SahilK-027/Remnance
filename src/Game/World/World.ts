import * as THREE from 'three';
import Lighting from './Lighting';

export default class World {
  // Placeholder until we add sky
  private static readonly SKY_COLOR = 0x87ceeb;
  private static readonly GROUND_SIZE = 40;

  private readonly cube: THREE.Mesh<
    THREE.BoxGeometry,
    THREE.MeshStandardMaterial
  >;
  private readonly ground: THREE.Mesh<
    THREE.PlaneGeometry,
    THREE.MeshStandardMaterial
  >;

  public readonly scene: THREE.Scene;
  public readonly lighting: Lighting;

  public constructor() {
    this.scene = new THREE.Scene();
    this.lighting = new Lighting(this.scene);
    this.cube = new THREE.Mesh(
      new THREE.BoxGeometry(1, 1, 1),
      new THREE.MeshStandardMaterial({ color: 0xc8b08a }),
    );
    this.ground = new THREE.Mesh(
      new THREE.PlaneGeometry(World.GROUND_SIZE, World.GROUND_SIZE),
      new THREE.MeshStandardMaterial({ color: 0x6b8a4e }),
    );

    this.createWorld();
  }

  public update(delta: number): void {
    this.cube.rotation.x += delta * 0.5;
    this.cube.rotation.y += delta * 0.7;
    this.lighting.update(this.cube.position, false);
  }

  public destroy(): void {
    this.lighting.destroy();
    for (const mesh of [this.cube, this.ground]) {
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
  }

  private createWorld(): void {
    this.scene.background = new THREE.Color(World.SKY_COLOR);
    this.cube.position.y = 1;
    this.cube.castShadow = true;
    this.ground.rotation.x = -Math.PI / 2;
    this.ground.receiveShadow = true;
    this.scene.add(this.cube, this.ground);
  }
}
