import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import { HURDLE_TRIAL } from '../../../Config/hurdleTrial';
import type { HurdlePost } from '../../../Types/hurdleTrial';
import type Physics from '../../Core/Physics/Physics';

export default class HurdleBodies {
  private readonly physics: Physics;
  private readonly bodies: RAPIER.RigidBody[];

  public constructor(
    physics: Physics,
    hurdles: readonly THREE.Matrix4[],
    gate: THREE.Matrix4,
    flag: THREE.Matrix4,
  ) {
    this.physics = physics;
    this.bodies = [];
    for (const matrix of hurdles) this.addHurdle(matrix);
    this.addBody(gate, HurdleBodies.posts(HURDLE_TRIAL.gatePost));
    this.addPole(flag);
  }

  public destroy(): void {
    for (const body of this.bodies) this.physics.world?.removeRigidBody(body);
  }

  private addHurdle(matrix: THREE.Matrix4): void {
    const { bar, post } = HURDLE_TRIAL;
    const { halfWidth, top, halfDepth } = bar;
    this.addBody(matrix, [
      RAPIER.ColliderDesc.cuboid(halfWidth, top / 2, halfDepth).setTranslation(
        0,
        top / 2,
        0,
      ),
      ...HurdleBodies.posts(post),
    ]);
  }

  private addPole(matrix: THREE.Matrix4): void {
    const { radius, halfHeight } = HURDLE_TRIAL.pole;
    this.addBody(matrix, [
      RAPIER.ColliderDesc.cylinder(halfHeight, radius).setTranslation(
        0,
        halfHeight,
        0,
      ),
    ]);
  }

  private addBody(
    matrix: THREE.Matrix4,
    colliders: readonly RAPIER.ColliderDesc[],
  ): void {
    const { world } = this.physics;
    if (!world) return;
    const position = new THREE.Vector3();
    const rotation = new THREE.Quaternion();
    matrix.decompose(position, rotation, new THREE.Vector3());
    const body = world.createRigidBody(
      RAPIER.RigidBodyDesc.fixed()
        .setTranslation(position.x, position.y, position.z)
        .setRotation(rotation),
    );
    for (const collider of colliders) world.createCollider(collider, body);
    this.bodies.push(body);
  }

  private static posts({
    offset,
    halfWidth,
    halfHeight,
    halfDepth,
  }: HurdlePost): RAPIER.ColliderDesc[] {
    return [offset, -offset].map((x) =>
      RAPIER.ColliderDesc.cuboid(
        halfWidth,
        halfHeight,
        halfDepth,
      ).setTranslation(x, halfHeight, 0),
    );
  }
}
