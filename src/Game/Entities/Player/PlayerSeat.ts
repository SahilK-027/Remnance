import * as THREE from 'three';
import type { RiderPoseConfig } from '../../../Types/mount';
import LimbReach from '../../Utils/LimbReach';

interface SeatBone {
  readonly bone: THREE.Object3D;
  readonly clip: THREE.Quaternion; // what the mixer left, put back before it runs again
}

interface SeatSide {
  readonly side: 1 | -1;
  readonly leg: SeatBone;
  readonly arm: SeatBone;
  readonly forearm: SeatBone;
  readonly hand: SeatBone;
}

export default class PlayerSeat {
  private static readonly EASE = 9;

  private readonly root: THREE.Object3D;
  private readonly sides: readonly SeatSide[];
  private readonly bones: readonly SeatBone[];
  private readonly reach: LimbReach;
  private readonly rootTurn: THREE.Quaternion;
  private readonly turn: THREE.Quaternion;
  private readonly axis: THREE.Vector3;
  private readonly target: THREE.Vector3;
  private readonly wrist: THREE.Vector3;
  private isApplied: boolean;
  private share: number; // 0 as the clip has her to 1 fully in the pose

  public pose: RiderPoseConfig | null;

  public constructor(root: THREE.Object3D) {
    this.root = root;
    this.sides = [this.findSide('Left', 1), this.findSide('Right', -1)];
    this.bones = this.sides.flatMap(({ leg, arm, forearm, hand }) => [
      leg,
      arm,
      forearm,
      hand,
    ]);
    this.reach = new LimbReach();
    this.rootTurn = new THREE.Quaternion();
    this.turn = new THREE.Quaternion();
    this.axis = new THREE.Vector3();
    this.target = new THREE.Vector3();
    this.wrist = new THREE.Vector3();
    this.isApplied = false;
    this.share = 0;
    this.pose = null;
  }

  public restore(): void {
    if (!this.isApplied) return;
    this.isApplied = false;
    for (const { bone, clip } of this.bones) bone.quaternion.copy(clip);
  }

  public apply(delta: number): void {
    const { pose, root, rootTurn } = this;
    if (!pose) {
      this.share = 0;
      return;
    }
    this.share += (1 - this.share) * (1 - Math.exp(-PlayerSeat.EASE * delta));
    this.isApplied = true;
    for (const { bone, clip } of this.bones) clip.copy(bone.quaternion);
    root.updateWorldMatrix(true, true);
    root.getWorldQuaternion(rootTurn);
    for (const one of this.sides) {
      this.axis.set(0, 0, 1);
      this.swing(one.leg.bone, one.side * pose.legSpread);
      this.placeHand(one, pose.hands);
      this.axis.set(1, 0, 0);
      this.swing(one.hand.bone, pose.handTilt);
    }
  }

  private swing(bone: THREE.Object3D, angle: number): void {
    this.axis.applyQuaternion(this.rootTurn);
    this.turn.setFromAxisAngle(this.axis, angle * this.share);
    this.reach.rotate(bone, this.turn);
  }

  private placeHand(
    { side, arm, forearm, hand }: SeatSide,
    [across, up, ahead]: RiderPoseConfig['hands'],
  ): void {
    const { target, wrist } = this;
    this.root.getWorldPosition(target);
    target.add(
      wrist.set(across * side, up, ahead).applyQuaternion(this.rootTurn),
    );
    hand.bone.getWorldPosition(wrist);
    this.reach.bend(
      arm.bone,
      forearm.bone,
      hand.bone,
      wrist.lerp(target, this.share),
    );
  }

  private findSide(name: 'Left' | 'Right', side: 1 | -1): SeatSide {
    return {
      side,
      leg: this.findBone(`mixamorig${name}UpLeg`),
      arm: this.findBone(`mixamorig${name}Arm`),
      forearm: this.findBone(`mixamorig${name}ForeArm`),
      hand: this.findBone(`mixamorig${name}Hand`),
    };
  }

  private findBone(name: string): SeatBone {
    const bone = this.root.getObjectByName(name);
    if (!bone) throw new Error(`Inyo bone "${name}" is missing`);
    return { bone, clip: new THREE.Quaternion() };
  }
}
