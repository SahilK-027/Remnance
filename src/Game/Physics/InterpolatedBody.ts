import type RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';

export default class InterpolatedBody {
  private readonly previous: THREE.Vector3; // position before the latest fixed step
  private readonly current: THREE.Vector3; // position after the latest fixed step

  public readonly body: RAPIER.RigidBody;

  public constructor(body: RAPIER.RigidBody) {
    this.body = body;
    this.previous = new THREE.Vector3();
    this.current = new THREE.Vector3();
    this.snap();
  }

  public snap(): void {
    const translation = this.body.translation();
    this.current.set(translation.x, translation.y, translation.z);
    this.previous.copy(this.current);
  }

  public beforeStep(): void {
    this.previous.copy(this.current);
  }

  public afterStep(): void {
    const translation = this.body.translation();
    this.current.set(translation.x, translation.y, translation.z);
  }

  public getPosition(alpha: number, target: THREE.Vector3): THREE.Vector3 {
    return target.lerpVectors(this.previous, this.current, alpha);
  }
}
