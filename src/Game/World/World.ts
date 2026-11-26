import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import type InterpolatedBody from '../Physics/InterpolatedBody';
import type Physics from '../Physics/Physics';
import Lighting from './Lighting';
import HeightField from './Terrain/HeightField';
import Terrain from './Terrain/Terrain';

export default class World {
  private static readonly SKY_COLOR = 0x87ceeb; // placeholder until we add sky
  private static readonly DROP_HEIGHT = 8; // m above the ground the test cube falls from

  private readonly cube: THREE.Mesh<
    THREE.BoxGeometry,
    THREE.MeshStandardMaterial
  >;
  private cubeBody: InterpolatedBody | null;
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
    this.cubeBody = null;
    this.terrain = null;
    this.heightField = null;

    this.createWorld();
  }

  public get focus(): THREE.Vector3 {
    return this.cube.position;
  }

  public setTerrain(heights: ArrayBuffer, physics: Physics): void {
    this.heightField = new HeightField(heights);
    this.terrain = new Terrain(this.heightField);
    this.scene.add(this.terrain.group);

    const start = this.heightField.getHeight(0, 0) + World.DROP_HEIGHT;
    this.cubeBody = physics.addBody(
      RAPIER.RigidBodyDesc.dynamic().setTranslation(0, start, 0),
    );
    if (!this.cubeBody || !physics.world) return;
    physics.world.createCollider(
      RAPIER.ColliderDesc.cuboid(0.5, 0.5, 0.5),
      this.cubeBody.body,
    );
    physics.addTerrainPatch(
      this.cubeBody,
      this.heightField,
      this.cube.position,
    );
    this.cube.position.set(0, start, 0);
  }

  public dropCube(): void {
    if (!this.cubeBody || !this.heightField) return;
    const { x, z } = this.cube.position;
    const start = this.heightField.getHeight(x, z) + World.DROP_HEIGHT;
    const body = this.cubeBody.body;
    body.setTranslation({ x, y: start, z }, true);
    body.setRotation({ x: 0.3, y: 0, z: 0.2, w: 1 }, true);
    body.setLinvel({ x: 0, y: 0, z: 0 }, true);
    body.setAngvel({ x: 0, y: 0, z: 0 }, true);
    this.cubeBody.snap();
  }

  public update(alpha: number): void {
    if (this.cubeBody) {
      this.cubeBody.getPosition(alpha, this.cube.position);
      const rotation = this.cubeBody.body.rotation();
      this.cube.quaternion.set(rotation.x, rotation.y, rotation.z, rotation.w);
    }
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
