import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import { PLAYER } from '../../../Config/player';
import type { VillageSurface } from '../../../Types/villages';
import type Physics from '../../Core/Physics/Physics';
import { appendTrimesh } from '../../Utils/trimesh';

export default class VillageSolids {
  private static readonly NAME =
    /^solid_(?<surface>wood|rock|grass|sand)_(?<kind>wall|prop)$/; // walls also stop the camera
  private static readonly TAG = 'villages';
  private static readonly WALK_FLAGS = RAPIER.TriMeshFlags.FIX_INTERNAL_EDGES; // without it thin boards push her from both faces and lock her in place

  private readonly physics: Physics;
  private readonly bodies: RAPIER.RigidBody[];
  private readonly handles: number[];

  public constructor(physics: Physics) {
    this.physics = physics;
    this.bodies = [];
    this.handles = [];
  }

  public take(model: THREE.Object3D): void {
    const { world } = this.physics;
    if (!world) return;
    model.updateMatrixWorld(true);
    const body = world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
    this.bodies.push(body);
    const solids = model.children.filter(
      (child): child is THREE.Mesh =>
        child instanceof THREE.Mesh && VillageSolids.NAME.test(child.name),
    );
    if (solids.length === 0) throw new Error('A village has no solid parts');
    for (const solid of solids) {
      this.add(body, solid);
      solid.removeFromParent();
    }
  }

  public show(isShown: boolean): void {
    this.physics.showColliders(VillageSolids.TAG, isShown);
  }

  public destroy(): void {
    const { physics } = this;
    for (const handle of this.handles) {
      physics.stepUps.delete(handle);
      physics.surfaces.delete(handle);
      physics.roofed.delete(handle);
      physics.cameraBlockers.delete(handle);
      physics.untagCollider(VillageSolids.TAG, handle);
    }
    for (const body of this.bodies) physics.world?.removeRigidBody(body);
    this.handles.length = 0;
    this.bodies.length = 0;
  }

  private add(body: RAPIER.RigidBody, solid: THREE.Mesh): void {
    const { physics } = this;
    const { surface, kind } = VillageSolids.NAME.exec(solid.name)?.groups ?? {};
    const vertices: number[] = [];
    const indices: number[] = [];
    appendTrimesh(solid.geometry, solid.matrixWorld, vertices, indices);
    solid.geometry.dispose();
    const collider = physics.world?.createCollider(
      RAPIER.ColliderDesc.trimesh(
        new Float32Array(vertices),
        new Uint32Array(indices),
        VillageSolids.WALK_FLAGS,
      ).setFriction(1),
      body,
    );
    if (!collider) return;
    const { handle } = collider;
    this.handles.push(handle);
    physics.stepUps.set(handle, PLAYER.stairs.height);
    physics.surfaces.set(handle, surface as VillageSurface);
    physics.roofed.add(handle);
    if (kind === 'wall') physics.cameraBlockers.add(handle);
    physics.tagCollider(VillageSolids.TAG, handle);
  }
}
