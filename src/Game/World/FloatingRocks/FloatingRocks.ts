import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { FLOATING_ROCKS } from '../../../Config/floatingRocks';
import type {
  FloatingRockLook,
  FloatingRockSite,
  FloatingRocksEvents,
  FloatingRocksSetup,
  FloatingRockUniform,
} from '../../../Types/floatingRocks';
import type { FlightObstacle } from '../../../Types/pets';
import EventEmitter from '../../Core/EventEmitter';
import type Physics from '../../Core/Physics/Physics';
import FloatingRockMaterial from './FloatingRockMaterial';

export default class FloatingRocks {
  private static readonly UP = new THREE.Vector3(0, 1, 0);
  public static readonly LOOK_UNIFORMS: readonly FloatingRockUniform[] = [
    'uPaintColor1',
    'uPaintColor2',
    'uRockColor1',
    'uRockColor2',
    'uCliffColorMap',
    'uCliffAoMap',
    'uCliffTiling',
    'uCliffColorStrength',
    'uCliffAoStrength',
  ];
  private static readonly SHAPE_NAME = 'floatingRock';
  private static readonly COLLIDER_SUFFIX = 'Collider';

  private readonly physics: Physics;
  private time: number; // s of bobbing so far
  private readonly bodies: RAPIER.RigidBody[];
  private readonly hulls: Float32Array[]; // world-space convex point set per site, built once physics is up
  private readonly meshes: THREE.Mesh[];
  private readonly rockByCollider: Map<number, number>; // collider handle to site index
  private readonly moss: FloatingRockMaterial;

  public readonly events: EventEmitter<FloatingRocksEvents>;
  public readonly group: THREE.Group;
  public readonly obstacles: FlightObstacle[]; // one round each rock for birds to fly about

  public constructor(setup: FloatingRocksSetup) {
    this.physics = setup.physics;
    this.time = 0;
    this.bodies = [];
    this.hulls = [];
    this.meshes = [];
    this.rockByCollider = new Map();
    this.moss = new FloatingRockMaterial(setup.texture, setup.look);
    this.events = new EventEmitter();
    this.group = new THREE.Group();
    this.group.name = 'floatingRocks';
    this.obstacles = [];

    this.setSites(setup);
  }

  public static lookFrom(
    uniforms: Record<string, THREE.IUniform>,
  ): FloatingRockLook {
    const look: Partial<FloatingRockLook> = {};
    for (const name of FloatingRocks.LOOK_UNIFORMS) {
      const uniform = uniforms[name];
      if (!uniform) throw new Error(`Terrain uniform "${name}" is missing`);
      look[name] = uniform;
    }
    return look as FloatingRockLook;
  }

  public visit(index: number): void {
    const site = FLOATING_ROCKS.sites[index];
    if (!site) return;
    this.events.emit(
      'visit',
      new THREE.Vector3(site.x, site.y + FLOATING_ROCKS.visitLift, site.z),
    );
  }

  public liftUnder(colliderHandle: number | null): number {
    if (colliderHandle === null) return 0;
    const index = this.rockByCollider.get(colliderHandle);
    return index === undefined ? 0 : (this.meshes[index]?.position.y ?? 0);
  }

  public update(delta: number): void {
    if (this.bodies.length < this.hulls.length) this.addBodies();
    this.time += delta;
    this.meshes.forEach((mesh, index) => {
      const lift = this.lift(index);
      mesh.position.y = lift;
      this.bodies[index]?.setNextKinematicTranslation({ x: 0, y: lift, z: 0 });
    });
  }

  public destroy(): void {
    for (const body of this.bodies) {
      for (let i = 0; i < body.numColliders(); i++) {
        this.physics.cameraBlockers.delete(body.collider(i).handle);
        this.physics.movingGround.delete(body.collider(i).handle);
      }
      this.physics.world?.removeRigidBody(body);
    }
    this.bodies.length = 0;
    this.rockByCollider.clear();
    for (const mesh of this.meshes) mesh.geometry.dispose();
    this.meshes.length = 0;
    this.moss.destroy();
    this.events.destroy();
    this.group.removeFromParent();
  }

  private setSites({ model, collider }: FloatingRocksSetup): void {
    FLOATING_ROCKS.sites.forEach((site, index) => {
      const name = FloatingRocks.SHAPE_NAME + String(site.shape);
      const matrix = FloatingRocks.siteMatrix(site);
      const shape = FloatingRocks.geometryOf(model, name);
      const hull = FloatingRocks.geometryOf(
        collider,
        `${name}${FloatingRocks.COLLIDER_SUFFIX}`,
      );

      const geometry = shape.applyMatrix4(matrix);
      geometry.computeBoundingSphere();
      const mesh = new THREE.Mesh(geometry, this.moss.material);
      mesh.name = FloatingRocks.SHAPE_NAME + String(index);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.group.add(mesh);
      this.meshes.push(mesh);

      const points = hull.applyMatrix4(matrix);
      this.hulls.push(
        new Float32Array(points.getAttribute('position').array as Float32Array),
      );
      points.computeBoundingSphere();
      const radius = points.boundingSphere?.radius ?? site.scale;
      this.obstacles.push({
        x: site.x,
        z: site.z,
        radius: radius + FLOATING_ROCKS.flightReach,
        top: site.y + FLOATING_ROCKS.flightReach,
      });
      points.dispose();
    });
  }

  private lift(index: number): number {
    const site = FLOATING_ROCKS.sites[index];
    if (!site) return 0;
    const { bobHeight, bobSway } = FLOATING_ROCKS;
    const turn = Math.PI * 2;
    const main = Math.sin((this.time / site.bobPeriod) * turn + site.bobPhase);
    const drift = Math.sin(
      (this.time / (site.bobPeriod * bobSway)) * turn + site.bobPhase * 2.3,
    );
    return bobHeight * (main * 0.75 + drift * 0.25);
  }

  private addBodies(): void {
    const world = this.physics.world;
    if (!world) return;
    for (const points of this.hulls) {
      const body = world.createRigidBody(
        RAPIER.RigidBodyDesc.kinematicPositionBased(),
      );
      const description = RAPIER.ColliderDesc.convexHull(points);
      if (description) {
        const collider = world.createCollider(
          description.setFriction(FLOATING_ROCKS.friction).setRestitution(0),
          body,
        );
        this.physics.cameraBlockers.add(collider.handle);
        this.physics.movingGround.add(collider.handle);
        this.rockByCollider.set(collider.handle, this.bodies.length);
      }
      this.bodies.push(body);
    }
  }

  private static siteMatrix(site: FloatingRockSite): THREE.Matrix4 {
    return new THREE.Matrix4().compose(
      new THREE.Vector3(site.x, site.y, site.z),
      new THREE.Quaternion().setFromAxisAngle(FloatingRocks.UP, site.yaw),
      new THREE.Vector3(site.scale, site.scale, site.scale),
    );
  }

  private static geometryOf(model: GLTF, name: string): THREE.BufferGeometry {
    const mesh = model.scene.getObjectByName(name);
    if (!(mesh instanceof THREE.Mesh)) {
      throw new Error(`Floating rock mesh "${name}" is missing`);
    }
    mesh.updateWorldMatrix(true, false);
    return (mesh.geometry as THREE.BufferGeometry)
      .clone()
      .applyMatrix4(mesh.matrixWorld);
  }
}
