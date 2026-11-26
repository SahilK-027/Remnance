import * as THREE from 'three';
import Lighting from './Lighting';
import HeightField from './Terrain/HeightField';
import Terrain from './Terrain/Terrain';

export default class World {
  private static readonly SKY_COLOR = 0x87ceeb; // placeholder until we add sky

  private readonly cube: THREE.Mesh<
    THREE.BoxGeometry,
    THREE.MeshStandardMaterial
  >;
  public terrain: Terrain | null;

  public readonly scene: THREE.Scene;
  public readonly lighting: Lighting;
  public heightField: HeightField | null;

  public constructor() {
    this.scene = new THREE.Scene();
    this.lighting = new Lighting(this.scene);
    this.cube = new THREE.Mesh(
      new THREE.BoxGeometry(1, 1, 1),
      new THREE.MeshStandardMaterial({ color: 0xc8b08a }),
    );
    this.terrain = null;
    this.heightField = null;

    this.createWorld();
  }

  public get focus(): THREE.Vector3 {
    return this.cube.position;
  }

  public setTerrain(heights: ArrayBuffer): void {
    this.heightField = new HeightField(heights);
    this.terrain = new Terrain(this.heightField);
    this.scene.add(this.terrain.group);
    this.cube.position.y = this.heightField.getHeight(0, 0) + 1;
  }

  public update(delta: number): void {
    this.cube.rotation.x += delta * 0.5;
    this.cube.rotation.y += delta * 0.7;
    this.lighting.update(this.cube.position, false);
    this.terrain?.update(this.cube.position);
  }

  public destroy(): void {
    this.lighting.destroy();
    this.terrain?.destroy();
    this.cube.geometry.dispose();
    this.cube.material.dispose();
  }

  private createWorld(): void {
    this.scene.background = new THREE.Color(World.SKY_COLOR);
    this.cube.position.y = 1;
    this.cube.castShadow = true;
    this.scene.add(this.cube);
  }
}
