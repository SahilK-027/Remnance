import * as THREE from 'three';

export default class LimbReach {
  private static readonly FULL_REACH = 0.999; // share of the limb's length

  private readonly start: THREE.Vector3;
  private readonly joint: THREE.Vector3;
  private readonly tip: THREE.Vector3;
  private readonly aim: THREE.Vector3;
  private readonly axis: THREE.Vector3;
  private readonly turn: THREE.Quaternion;
  private readonly parent: THREE.Quaternion;
  private readonly tipRotation: THREE.Quaternion; // kept, so a sole or a palm stays level

  public constructor() {
    this.start = new THREE.Vector3();
    this.joint = new THREE.Vector3();
    this.tip = new THREE.Vector3();
    this.aim = new THREE.Vector3();
    this.axis = new THREE.Vector3();
    this.turn = new THREE.Quaternion();
    this.parent = new THREE.Quaternion();
    this.tipRotation = new THREE.Quaternion();
  }

  public bend(
    upper: THREE.Object3D,
    middle: THREE.Object3D,
    end: THREE.Object3D,
    target: THREE.Vector3,
  ): void {
    const { start, joint, tip, aim, axis, turn } = this;
    upper.updateWorldMatrix(true, true);
    upper.getWorldPosition(start);
    middle.getWorldPosition(joint);
    end.getWorldPosition(tip);
    end.getWorldQuaternion(this.tipRotation);

    const first = start.distanceTo(joint);
    const second = joint.distanceTo(tip);
    const reach = Math.min(
      start.distanceTo(target),
      (first + second) * LimbReach.FULL_REACH,
    );
    const wanted = LimbReach.angle(first, second, reach);
    const current = LimbReach.angle(first, second, start.distanceTo(tip));
    axis.subVectors(start, joint).cross(tip.sub(joint)).normalize();
    this.rotate(middle, turn.setFromAxisAngle(axis, wanted - current));

    end.getWorldPosition(tip);
    turn.setFromUnitVectors(
      tip.sub(start).normalize(),
      aim.subVectors(target, start).normalize(),
    );
    this.rotate(upper, turn);

    middle.getWorldQuaternion(this.parent);
    end.quaternion.copy(this.parent.invert()).multiply(this.tipRotation);
  }

  public rotate(bone: THREE.Object3D, turn: THREE.Quaternion): void {
    if (!bone.parent) return;
    bone.parent.getWorldQuaternion(this.parent);
    turn.multiply(this.parent);
    bone.quaternion.premultiply(turn).premultiply(this.parent.invert());
    bone.updateWorldMatrix(false, true);
  }

  public turnTo(bone: THREE.Object3D, world: THREE.Quaternion): void {
    if (!bone.parent) return;
    bone.parent.getWorldQuaternion(this.parent);
    bone.quaternion.copy(this.parent.invert()).multiply(world);
    bone.updateWorldMatrix(false, true);
  }

  private static angle(first: number, second: number, reach: number): number {
    const cosine =
      (first * first + second * second - reach * reach) / (2 * first * second);
    return Math.acos(THREE.MathUtils.clamp(cosine, -1, 1));
  }
}
