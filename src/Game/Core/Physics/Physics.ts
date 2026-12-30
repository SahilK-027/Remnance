import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import { PHYSICS } from '../../../Config/physics';
import type { FootSurface } from '../../../Types/audio';
import type { RayHit } from '../../../Types/physics';
import type HeightField from '../../World/Terrain/HeightField';
import { createColliderViewMaterial } from './colliderViewMaterial';
import InterpolatedBody from './InterpolatedBody';
import TerrainPatch from './TerrainPatch';

export default class Physics {
  private static readonly STATIC_ONLY = (RAPIER.QueryFilterFlags
    .EXCLUDE_DYNAMIC |
    RAPIER.QueryFilterFlags.EXCLUDE_KINEMATIC) as RAPIER.QueryFilterFlags;
  private static readonly GROUND_RAY_LIFT = 5; // ground ray starts this far above the body so it never begins inside the ground
  private static readonly FLOOR_RAY_LIFT = 1; // under a roof the ground ray starts this low instead
  private static readonly SURFACE_LIFT = 0.6;
  private static readonly SURFACE_REACH = 1.2;
  private static readonly DOWN = { x: 0, y: -1, z: 0 } as const;
  private static readonly TOUCH_GAP = 0.05; // off a surface, so a ray along or into it is not blocked at once
  private static readonly UP = { x: 0, y: 1, z: 0 } as const;
  private static readonly UNTURNED = { x: 0, y: 0, z: 0, w: 1 } as const;
  private static readonly SOLID_SHAPES: ReadonlySet<RAPIER.ShapeType> = new Set(
    [
      RAPIER.ShapeType.Ball,
      RAPIER.ShapeType.Cuboid,
      RAPIER.ShapeType.Capsule,
      RAPIER.ShapeType.Cylinder,
      RAPIER.ShapeType.ConvexPolyhedron,
    ],
  ); // filled shapes, a body can be pushed out of these
  private static readonly UPRIGHT = 0.5; // sideways share of a contact below which it is pushed away from the middle instead
  private static initPromise: Promise<void> | null = null; // one WASM init shared by every Physics, cleared on failure so it can retry

  private readonly bodies: Set<InterpolatedBody>;
  private readonly patches: Map<InterpolatedBody, TerrainPatch>;
  private readonly way: THREE.Vector3;
  private readonly touch: THREE.Vector3;
  private readonly touchHit: RayHit;
  private ray: RAPIER.Ray | null;
  private physicsDestroyed: boolean;
  private patchViewMaterial: THREE.MeshBasicMaterial | null;
  private colliderLines: THREE.LineSegments | null;
  private readonly viewTags: Map<string, Set<number>>;
  private readonly shownTags: Set<string>;
  private readonly isShown: (collider: RAPIER.Collider) => boolean;
  private readonly isCameraBlocker: (collider: RAPIER.Collider) => boolean;
  private readonly isGround: (collider: RAPIER.Collider) => boolean; // fixed colliders plus the moving ground
  private readonly isSolid: (collider: RAPIER.Collider) => boolean;
  private readonly isObject: (collider: RAPIER.Collider) => boolean; // anything built or grown, not the ground or a region border
  private readonly isRoofed: (collider: RAPIER.Collider) => boolean;

  public world: RAPIER.World | null;
  public readonly group: THREE.Group;
  public readonly deflectingColliders: Set<number>; // handles arrows bounce off instead of sticking in
  public readonly movingGround: Set<number>; // handles of moving, kinematic colliders Inyo can stand on, which the ground ray must see
  public readonly stepUps: Map<number, number>; // by handle, the height Inyo steps up at once onto a spring pad or small stone outdoors
  public readonly cameraBlockers: Set<number>; // handles the orbit camera pulls in front of
  public readonly roofed: Set<number>; // handles of buildings with room to walk under their roofs
  public readonly surfaces: Map<number, FootSurface>; // by handle, what steps on it sound like

  public constructor() {
    this.bodies = new Set();
    this.patches = new Map();
    this.way = new THREE.Vector3();
    this.touch = new THREE.Vector3();
    this.touchHit = Physics.createRayHit();
    this.ray = null;
    this.physicsDestroyed = false;
    this.patchViewMaterial = null;
    this.colliderLines = null;
    this.viewTags = new Map();
    this.shownTags = new Set();
    this.isShown = (collider) => {
      for (const tag of this.shownTags) {
        if (this.viewTags.get(tag)?.has(collider.handle)) return true;
      }
      return false;
    };
    this.world = null;
    this.group = new THREE.Group();
    this.deflectingColliders = new Set();
    this.movingGround = new Set();
    this.stepUps = new Map();
    this.cameraBlockers = new Set();
    this.roofed = new Set();
    this.surfaces = new Map();
    this.isCameraBlocker = (collider) =>
      this.cameraBlockers.has(collider.handle);
    this.isSolid = (collider) =>
      !collider.isSensor() && Physics.SOLID_SHAPES.has(collider.shapeType());
    this.isObject = (collider) =>
      !collider.isSensor() &&
      !this.deflectingColliders.has(collider.handle) &&
      !this.isTerrainPatch(collider);
    this.isRoofed = (collider) => this.roofed.has(collider.handle);
    this.isGround = (collider) =>
      collider.parent()?.isFixed() === true ||
      this.movingGround.has(collider.handle);
  }

  public get colliderCount(): number {
    return this.world?.colliders.len() ?? 0;
  }

  public get bodyCount(): number {
    return this.world?.bodies.len() ?? 0;
  }

  public static createRayHit(): RayHit {
    return {
      hit: false,
      distance: 0,
      point: new THREE.Vector3(),
      normal: new THREE.Vector3(),
      colliderHandle: null,
    };
  }

  public static init(): Promise<void> {
    Physics.initPromise ??= RAPIER.init().catch((error: unknown) => {
      Physics.initPromise = null;
      throw error;
    });
    return Physics.initPromise;
  }

  public showTerrainPatches(show: boolean): void {
    if (show && !this.patchViewMaterial) {
      this.patchViewMaterial = createColliderViewMaterial();
      for (const patch of this.patches.values()) this.addPatchView(patch);
    } else if (!show && this.patchViewMaterial) {
      for (const patch of this.patches.values()) patch.removeView();
      this.patchViewMaterial.dispose();
      this.patchViewMaterial = null;
    }
  }

  public tagCollider(tag: string, handle: number): void {
    let handles = this.viewTags.get(tag);
    if (!handles) {
      handles = new Set();
      this.viewTags.set(tag, handles);
    }
    handles.add(handle);
  }

  public untagCollider(tag: string, handle: number): void {
    this.viewTags.get(tag)?.delete(handle);
  }

  public showColliders(tag: string, show: boolean): void {
    if (show) this.shownTags.add(tag);
    else this.shownTags.delete(tag);
    this.syncColliderLines();
  }

  public hideColliders(): void {
    this.shownTags.clear();
    this.syncColliderLines();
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
    const patch = new TerrainPatch(this.world, heightField, target, body.body);
    this.patches.set(body, patch);
    if (this.patchViewMaterial) this.addPatchView(patch);
  }

  public step(fixedDelta: number): void {
    if (!this.world) return;
    this.world.timestep = fixedDelta;

    for (const patch of this.patches.values()) patch.update();
    for (const body of this.bodies) body.beforeStep();
    this.world.step();
    for (const body of this.bodies) body.afterStep();
    if (this.colliderLines) this.drawColliders();
  }

  public castRay(
    origin: THREE.Vector3,
    direction: THREE.Vector3,
    maxDistance: number,
    result: RayHit,
    excludeTerrainPatchOf?: InterpolatedBody,
    groups?: number,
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
      groups,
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

  public leadsOut(hit: RayHit, direction: THREE.Vector3): boolean {
    if (hit.colliderHandle === null) return false;
    const middle = this.world?.getCollider(hit.colliderHandle).translation();
    if (!middle) return false;
    return (
      (hit.point.x - middle.x) * direction.x +
        (hit.point.z - middle.z) * direction.z >
      0
    );
  }

  public sweep(
    shape: RAPIER.Shape,
    position: THREE.Vector3,
    rotation: THREE.Quaternion,
    direction: THREE.Vector3,
    distance: number,
  ): number {
    const hit = this.world?.castShape(
      position,
      rotation,
      direction,
      shape,
      0,
      distance,
      false,
      Physics.STATIC_ONLY,
      undefined,
      undefined,
      undefined,
      this.isSolid,
    );
    return hit ? Math.min(distance, hit.time_of_impact) : distance;
  }

  public sweepBall(
    position: THREE.Vector3,
    direction: THREE.Vector3,
    distance: number,
    radius: number,
    normal: THREE.Vector3,
  ): number {
    const hit = this.world?.castShape(
      position,
      Physics.UNTURNED,
      direction,
      new RAPIER.Ball(radius),
      0,
      distance,
      false,
      Physics.STATIC_ONLY,
      undefined,
      undefined,
      undefined,
      this.isObject,
    );
    if (!hit) return distance;
    const run = Math.min(distance, hit.time_of_impact);
    normal.copy(direction).multiplyScalar(run).add(position);
    const near = hit.collider.projectPoint(normal, false)?.point;
    if (near) normal.sub(near);
    if (!near || normal.lengthSq() < 1e-8) normal.copy(direction).negate();
    normal.normalize();
    return run;
  }

  public isUnderRoof(spot: THREE.Vector3, reach: number): boolean {
    if (!this.world || !this.ray) return false;
    this.setRay(spot.x, spot.y, spot.z, Physics.UP);
    return (
      this.world.castRay(
        this.ray,
        reach,
        true,
        Physics.STATIC_ONLY,
        undefined,
        undefined,
        undefined,
        this.isRoofed,
      ) !== null
    );
  }

  public pushOut(
    shape: RAPIER.Shape,
    position: THREE.Vector3,
    rotation: THREE.Quaternion,
    slack: number,
    push: THREE.Vector3,
  ): boolean {
    push.set(0, 0, 0);
    let deepest = slack;
    this.world?.intersectionsWithShape(
      position,
      rotation,
      shape,
      (collider) => {
        const contact = collider.contactShape(shape, position, rotation, 0);
        const depth = -(contact?.distance ?? 0);
        if (!contact || depth <= deepest) return true;
        deepest = depth;
        push.set(contact.normal1.x, 0, contact.normal1.z);
        const share = push.length();
        if (share < Physics.UPRIGHT) {
          const middle = collider.translation();
          push.set(position.x - middle.x, 0, position.z - middle.z);
        }
        push.setLength(depth / Math.max(share, Physics.UPRIGHT));
        return true;
      },
      Physics.STATIC_ONLY,
      undefined,
      undefined,
      undefined,
      this.isSolid,
    );
    return deepest > slack;
  }

  public castCameraBlock(
    origin: THREE.Vector3,
    direction: THREE.Vector3,
    maxDistance: number,
  ): number {
    if (!this.world || !this.ray || this.cameraBlockers.size === 0)
      return maxDistance;
    this.setRay(origin.x, origin.y, origin.z, direction);
    const hit = this.world.castRay(
      this.ray,
      maxDistance,
      true,
      Physics.STATIC_ONLY,
      undefined,
      undefined,
      undefined,
      this.isCameraBlocker,
    );
    return hit ? hit.timeOfImpact : maxDistance;
  }

  public isWalled(from: THREE.Vector3, to: THREE.Vector3): boolean {
    const length = from.distanceTo(to) - Physics.TOUCH_GAP;
    if (length <= 0) return false;
    const way = this.way.subVectors(to, from).normalize();
    return this.castCameraBlock(from, way, length) < length;
  }

  public isBuilding(point: THREE.Vector3, normal: THREE.Vector3): boolean {
    const { way, touch, touchHit } = this;
    touch.copy(point).addScaledVector(normal, Physics.TOUCH_GAP);
    way.copy(normal).negate();
    this.castRay(touch, way, Physics.TOUCH_GAP * 2, touchHit);
    const { colliderHandle } = touchHit;
    return colliderHandle !== null && this.roofed.has(colliderHandle);
  }

  public castGround(
    position: THREE.Vector3,
    maxDistance: number,
    result: RayHit,
    lift = Physics.GROUND_RAY_LIFT,
  ): RayHit {
    result.hit = false;
    result.distance = 0;
    result.colliderHandle = null;
    if (!this.world || !this.ray) return result;

    this.setRay(position.x, position.y + lift, position.z, Physics.DOWN);
    const hit = this.world.castRayAndGetNormal(
      this.ray,
      maxDistance + lift,
      true,
      RAPIER.QueryFilterFlags.EXCLUDE_DYNAMIC,
      undefined,
      undefined,
      undefined,
      this.isGround,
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

  public castFloor(
    position: THREE.Vector3,
    maxDistance: number,
    result: RayHit,
  ): RayHit {
    const lift = Physics.FLOOR_RAY_LIFT;
    const { colliderHandle, point } = this.castGround(
      position,
      maxDistance,
      result,
    );
    const isRoof =
      colliderHandle !== null &&
      this.roofed.has(colliderHandle) &&
      point.y > position.y + lift;
    return isRoof
      ? this.castGround(position, maxDistance, result, lift)
      : result;
  }

  public surfaceUnder(x: number, y: number, z: number): FootSurface | null {
    if (!this.world || !this.ray || this.surfaces.size === 0) return null;
    this.setRay(x, y + Physics.SURFACE_LIFT, z, Physics.DOWN);
    const hit = this.world.castRay(
      this.ray,
      Physics.SURFACE_REACH,
      true,
      Physics.STATIC_ONLY,
    );
    return hit ? (this.surfaces.get(hit.collider.handle) ?? null) : null;
  }

  public destroy(): void {
    this.physicsDestroyed = true;
    this.showTerrainPatches(false);
    this.hideColliders();
    this.group.removeFromParent();
    for (const patch of this.patches.values()) patch.destroy();
    this.patches.clear();
    this.bodies.clear();
    this.deflectingColliders.clear();
    this.movingGround.clear();
    this.stepUps.clear();
    this.cameraBlockers.clear();
    this.roofed.clear();
    this.surfaces.clear();
    this.viewTags.clear();
    this.ray = null;
    this.world?.free();
    this.world = null;
  }

  private isTerrainPatch(collider: RAPIER.Collider): boolean {
    const handle = collider.parent()?.handle;
    for (const { body } of this.patches.values())
      if (body?.handle === handle) return true;
    return false;
  }

  private syncColliderLines(): void {
    const any = this.shownTags.size > 0;
    if (any && !this.colliderLines) {
      const material = new THREE.LineBasicMaterial({
        vertexColors: true,
        depthTest: false,
        transparent: true,
      });
      this.colliderLines = new THREE.LineSegments(
        new THREE.BufferGeometry(),
        material,
      );
      this.colliderLines.name = 'colliderLines';
      this.colliderLines.frustumCulled = false;
      this.colliderLines.renderOrder = 1000;
      this.group.add(this.colliderLines);
    } else if (!any && this.colliderLines) {
      this.colliderLines.geometry.dispose();
      (this.colliderLines.material as THREE.Material).dispose();
      this.colliderLines.removeFromParent();
      this.colliderLines = null;
    }
    this.drawColliders();
  }

  private drawColliders(): void {
    const lines = this.colliderLines;
    if (!lines || !this.world) return;
    const { vertices, colors } = this.world.debugRender(
      undefined,
      this.isShown,
    );
    const geometry = lines.geometry;
    geometry.setAttribute(
      'position',
      new THREE.BufferAttribute(vertices.slice(), 3),
    );
    geometry.setAttribute(
      'color',
      new THREE.BufferAttribute(colors.slice(), 4),
    );
  }

  private addPatchView(patch: TerrainPatch): void {
    if (this.patchViewMaterial) {
      this.group.add(patch.createView(this.patchViewMaterial));
    }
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
