import * as THREE from 'three';
import { HORSE } from '../../../Config/horse';
import type { HorseFoot } from '../../../Types/horse';

interface Leg {
  readonly upper: THREE.Object3D;
  readonly middle: THREE.Object3D;
  readonly end: THREE.Object3D; // cannon bone, keeps its angle so the hoof rises straight up
  readonly rest: readonly [
    THREE.Quaternion,
    THREE.Quaternion,
    THREE.Quaternion,
  ]; // rotations the clip left
}

export default class HorseLegs {
  public static readonly CHAINS = [
    { front: 1, left: 1, bones: ['humerusL', 'forearmL', 'cannonFL'] },
    { front: 1, left: -1, bones: ['humerusR', 'forearmR', 'cannonFR'] },
    { front: -1, left: 1, bones: ['femurL', 'tibiaL', 'cannonHL'] },
    { front: -1, left: -1, bones: ['femurR', 'tibiaR', 'cannonHR'] },
  ] as const;

  private static readonly MIN_LIFT = 0.005; // m
  private static readonly FULL_REACH = 0.999; // share of the leg's length

  private readonly legs: Leg[];
  private readonly start: THREE.Vector3;
  private readonly joint: THREE.Vector3;
  private readonly foot: THREE.Vector3;
  private readonly target: THREE.Vector3;
  private readonly axis: THREE.Vector3;
  private readonly turn: THREE.Quaternion;
  private readonly parent: THREE.Quaternion;
  private readonly footRotation: THREE.Quaternion;
  private isBent: boolean;

  public constructor(model: THREE.Object3D) {
    const find = (name: string): THREE.Object3D => {
      const bone = model.getObjectByName(name);
      if (!bone) throw new Error(`Horse bone "${name}" is missing`);
      return bone;
    };
    this.legs = HorseLegs.CHAINS.map(({ bones: [upper, middle, end] }) => ({
      upper: find(upper),
      middle: find(middle),
      end: find(end),
      rest: [
        new THREE.Quaternion(),
        new THREE.Quaternion(),
        new THREE.Quaternion(),
      ],
    }));
    this.start = new THREE.Vector3();
    this.joint = new THREE.Vector3();
    this.foot = new THREE.Vector3();
    this.target = new THREE.Vector3();
    this.axis = new THREE.Vector3();
    this.turn = new THREE.Quaternion();
    this.parent = new THREE.Quaternion();
    this.footRotation = new THREE.Quaternion();
    this.isBent = false;
  }

  public release(): void {
    if (!this.isBent) return;
    for (const { upper, middle, end, rest } of this.legs) {
      upper.quaternion.copy(rest[0]);
      middle.quaternion.copy(rest[1]);
      end.quaternion.copy(rest[2]);
    }
    this.isBent = false;
  }

  public lift(feet: readonly HorseFoot[]): void {
    if (feet.every(({ lift }) => lift < HorseLegs.MIN_LIFT)) return;
    for (const [i, leg] of this.legs.entries()) {
      leg.rest[0].copy(leg.upper.quaternion);
      leg.rest[1].copy(leg.middle.quaternion);
      leg.rest[2].copy(leg.end.quaternion);
      const height = Math.min(feet[i]?.lift ?? 0, HORSE.maxLift);
      if (height >= HorseLegs.MIN_LIFT) this.raise(leg, height);
    }
    this.isBent = true;
  }

  private raise(leg: Leg, height: number): void {
    const { start, joint, foot, target, axis, turn } = this;
    const { upper, middle, end } = leg;
    upper.updateWorldMatrix(true, true);
    upper.getWorldPosition(start);
    middle.getWorldPosition(joint);
    end.getWorldPosition(foot);
    end.getWorldQuaternion(this.footRotation);
    target.copy(foot);
    target.y += height;

    const thigh = start.distanceTo(joint);
    const shin = joint.distanceTo(foot);
    const reach = Math.min(
      start.distanceTo(target),
      (thigh + shin) * HorseLegs.FULL_REACH,
    );
    const wanted = HorseLegs.angle(thigh, shin, reach);
    const current = HorseLegs.angle(thigh, shin, start.distanceTo(foot));
    axis.subVectors(start, joint).cross(foot.sub(joint)).normalize();
    this.rotate(middle, turn.setFromAxisAngle(axis, wanted - current));

    end.getWorldPosition(foot);
    turn.setFromUnitVectors(
      foot.sub(start).normalize(),
      target.sub(start).normalize(),
    );
    this.rotate(upper, turn);

    middle.getWorldQuaternion(this.parent);
    end.quaternion.copy(this.parent.invert()).multiply(this.footRotation);
  }

  private rotate(bone: THREE.Object3D, turn: THREE.Quaternion): void {
    if (!bone.parent) return;
    bone.parent.getWorldQuaternion(this.parent);
    turn.multiply(this.parent);
    bone.quaternion.premultiply(turn).premultiply(this.parent.invert());
    bone.updateWorldMatrix(false, true);
  }

  private static angle(thigh: number, shin: number, reach: number): number {
    const cosine =
      (thigh * thigh + shin * shin - reach * reach) / (2 * thigh * shin);
    return Math.acos(THREE.MathUtils.clamp(cosine, -1, 1));
  }
}
