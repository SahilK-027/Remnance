import RAPIER from '@dimforge/rapier3d-compat';
import type * as THREE from 'three';
import { PHYSICS } from '../../Config/physics';
import type { RayHit } from '../../Types/physics';
import type HeightField from '../World/Terrain/HeightField';
import InterpolatedBody from './InterpolatedBody';
import TerrainPatch from './TerrainPatch';

export default class Physics {
  private static readonly STATIC_ONLY = (RAPIER.QueryFilterFlags
    .EXCLUDE_DYNAMIC |
    RAPIER.QueryFilterFlags.EXCLUDE_KINEMATIC) as RAPIER.QueryFilterFlags; // rays see fixed colliders only
  private static readonly GROUND_RAY_LIFT = 5; // m, ground ray starts this far above the body so it never begins inside the ground
  private static readonly DOWN = { x: 0, y: -1, z: 0 } as const;
  private static initPromise: Promise<void> | null = null; // one WASM init shared by every Physics, cleared on failure so it can retry

  private readonly bodies: Set<InterpolatedBody>;
  private readonly patches: Map<InterpolatedBody, TerrainPatch>;
  private ray: RAPIER.Ray | null; // reused for every cast, origin and direction set each time
  private physicsDestroyed: boolean;

  public world: RAPIER.World | null;

  public constructor() {
    this.bodies = new Set();
    this.patches = new Map();
    this.ray = null;
    this.physicsDestroyed = false;
    this.world = null;
  }

  public static init(): Promise<void> {
    Physics.initPromise ??= RAPIER.init().catch((error: unknown) => {
      Physics.initPromise = null;
      throw error;
    });
    return Physics.initPromise;
  }

  public async load(): Promise<void> {
    await Physics.init();
    if (this.physicsDestroyed) return;

    this.world = new RAPIER.World({ x: 0, y: PHYSICS.gravity, z: 0 });
    this.ray = new RAPIER.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: -1, z: 0 });
  }

  public addBody(description: RAPIER.RigidBodyDesc): InterpolatedBody | null {
    if (!this.world) return null;
    const body = new InterpolatedBody(this.world.createRigidBody(description));
    this.bodies.add(body);
    return body;
  }

  public removeBody(body: InterpolatedBody): void {
    this.patches.get(body)?.destroy();
    this.patches.delete(body);
    this.bodies.delete(body);
    this.world?.removeRigidBody(body.body);
  }

  public addTerrainPatch(
    body: InterpolatedBody,
    heightField: HeightField,
    target: THREE.Vector3,
  ): void {
    if (!this.world || this.patches.has(body)) return;
    this.patches.set(
      body,
      new TerrainPatch(this.world, heightField, target, body.body),
    );
  }

  public step(steps: number, fixedDelta: number): void {
    if (!this.world || steps === 0) return;
    this.world.timestep = fixedDelta;

    for (let i = 0; i < steps; i++) {
      for (const patch of this.patches.values()) patch.update();
      for (const body of this.bodies) body.beforeStep();
      this.world.step();
      for (const body of this.bodies) body.afterStep();
    }
  }

  public castRay(
    origin: THREE.Vector3,
    direction: THREE.Vector3,
    maxDistance: number,
    result: RayHit,
    excludeTerrainPatchOf?: InterpolatedBody,
  ): RayHit {
    result.hit = false;
    result.distance = 0;
    result.colliderHandle = null;
    if (!this.world || !this.ray) return result;

    this.setRay(origin.x, origin.y, origin.z, direction);
    const excluded = excludeTerrainPatchOf
      ? (this.patches.get(excludeTerrainPatchOf)?.body ?? undefined)
      : undefined;
    const hit = this.world.castRayAndGetNormal(
      this.ray,
      maxDistance,
      true,
      Physics.STATIC_ONLY,
      undefined,
      undefined,
      excluded,
    );
    if (!hit) return result;

    const point = this.ray.pointAt(hit.timeOfImpact);
    result.hit = true;
    result.distance = hit.timeOfImpact;
    result.point.set(point.x, point.y, point.z);
    result.normal.set(hit.normal.x, hit.normal.y, hit.normal.z);
    result.colliderHandle = hit.collider.handle;
    return result;
  }

  public castGround(
    position: THREE.Vector3,
    maxDistance: number,
    result: RayHit,
  ): RayHit {
    const lift = Physics.GROUND_RAY_LIFT;
    result.hit = false;
    result.distance = 0;
    result.colliderHandle = null;
    if (!this.world || !this.ray) return result;

    this.setRay(position.x, position.y + lift, position.z, Physics.DOWN);
    const hit = this.world.castRayAndGetNormal(
      this.ray,
      maxDistance + lift,
      true,
      Physics.STATIC_ONLY,
    );
    if (!hit) return result;

    result.hit = true;
    result.distance = Math.max(0, hit.timeOfImpact - lift);
    result.point.set(
      position.x,
      position.y + lift - hit.timeOfImpact,
      position.z,
    );
    result.normal.set(hit.normal.x, hit.normal.y, hit.normal.z);
    result.colliderHandle = hit.collider.handle;
    return result;
  }

  public destroy(): void {
    this.physicsDestroyed = true;
    for (const patch of this.patches.values()) patch.destroy();
    this.patches.clear();
    this.bodies.clear();
    this.ray = null;
    this.world?.free();
    this.world = null;
  }

  private setRay(
    originX: number,
    originY: number,
    originZ: number,
    direction: { readonly x: number; readonly y: number; readonly z: number },
  ): void {
    if (!this.ray) return;
    this.ray.origin.x = originX;
    this.ray.origin.y = originY;
    this.ray.origin.z = originZ;
    this.ray.dir.x = direction.x;
    this.ray.dir.y = direction.y;
    this.ray.dir.z = direction.z;
  }
}
