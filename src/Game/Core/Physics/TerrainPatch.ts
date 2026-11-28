import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import { PHYSICS } from '../../../Config/physics';
import type HeightField from '../../World/Terrain/HeightField';

export default class TerrainPatch {
  private readonly world: RAPIER.World;
  private readonly heightField: HeightField;
  private readonly target: THREE.Vector3;
  private readonly velocitySource: RAPIER.RigidBody | null; // pushes the next patch ahead of movement
  private readonly vertices: Float32Array;
  private readonly indices: Uint32Array;
  private centreX: number;
  private centreZ: number;
  private view: THREE.Mesh<THREE.BufferGeometry, THREE.Material> | null;

  public body: RAPIER.RigidBody | null;

  public constructor(
    world: RAPIER.World,
    heightField: HeightField,
    target: THREE.Vector3,
    velocitySource: RAPIER.RigidBody | null,
  ) {
    const side = PHYSICS.terrainPatch.resolution + 1;
    this.world = world;
    this.heightField = heightField;
    this.target = target;
    this.velocitySource = velocitySource;
    this.vertices = new Float32Array(side * side * 3);
    this.indices = this.buildIndices(side);
    this.centreX = 0;
    this.centreZ = 0;
    this.view = null;
    this.body = null;

    this.centreOn(target.x, target.z);
  }

  public update(): void {
    const { rebuildDistance, lookAhead } = PHYSICS.terrainPatch;
    const offsetX = this.target.x - this.centreX;
    const offsetZ = this.target.z - this.centreZ;
    if (offsetX * offsetX + offsetZ * offsetZ <= rebuildDistance ** 2) return;

    let centreX = this.target.x;
    let centreZ = this.target.z;
    const velocity = this.velocitySource?.linvel();
    if (velocity) {
      const speed = Math.hypot(velocity.x, velocity.z);
      if (speed > 0.1) {
        centreX += (velocity.x / speed) * lookAhead * rebuildDistance;
        centreZ += (velocity.z / speed) * lookAhead * rebuildDistance;
      }
    }
    this.centreOn(centreX, centreZ);
  }

  public createView(material: THREE.Material): THREE.Mesh {
    if (this.view) return this.view;

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute(
      'position',
      new THREE.BufferAttribute(this.vertices, 3),
    );
    geometry.setIndex(new THREE.BufferAttribute(this.indices, 1));
    this.view = new THREE.Mesh(geometry, material);
    this.view.frustumCulled = false;
    return this.view;
  }

  public removeView(): void {
    if (!this.view) return;

    this.view.removeFromParent();
    this.view.geometry.dispose();
    this.view = null;
  }

  public destroy(): void {
    this.removeView();
    if (this.body) this.world.removeRigidBody(this.body);
    this.body = null;
  }

  private centreOn(centreX: number, centreZ: number): void {
    this.centreX = centreX;
    this.centreZ = centreZ;
    this.sampleHeights();
    if (this.view)
      this.view.geometry.getAttribute('position').needsUpdate = true;

    const collider = RAPIER.ColliderDesc.trimesh(this.vertices, this.indices)
      .setFriction(PHYSICS.terrainPatch.friction)
      .setRestitution(0);
    const body = this.world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
    this.world.createCollider(collider, body);

    if (this.body) this.world.removeRigidBody(this.body);
    this.body = body;
  }

  private sampleHeights(): void {
    const { size, resolution, heightPadding } = PHYSICS.terrainPatch;
    const cellSize = size / resolution;
    const startX = this.centreX - size / 2;
    const startZ = this.centreZ - size / 2;
    let write = 0;

    for (let row = 0; row <= resolution; row++) {
      for (let col = 0; col <= resolution; col++) {
        const x = startX + col * cellSize;
        const z = startZ + row * cellSize;
        this.vertices[write++] = x;
        this.vertices[write++] =
          this.heightField.getHeight(x, z) + heightPadding;
        this.vertices[write++] = z;
      }
    }
  }

  private buildIndices(side: number): Uint32Array {
    const indices = new Uint32Array((side - 1) * (side - 1) * 6);
    let write = 0;
    for (let row = 0; row < side - 1; row++) {
      for (let col = 0; col < side - 1; col++) {
        const topLeft = row * side + col;
        const bottomLeft = topLeft + side;
        indices[write++] = topLeft;
        indices[write++] = bottomLeft;
        indices[write++] = topLeft + 1;
        indices[write++] = topLeft + 1;
        indices[write++] = bottomLeft;
        indices[write++] = bottomLeft + 1;
      }
    }
    return indices;
  }
}
