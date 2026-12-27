import * as THREE from 'three';
import type { BirdPose, BoneSteeringConfig } from '../../../Types/pets';

interface SteeredBone {
  readonly bone: THREE.Object3D;
  readonly yawAxis: THREE.Vector3; // model up in the bone's frame
  readonly rollAxis: THREE.Vector3; // model forward in the bone's frame
}

export default class BoneSteering {
  private static readonly RESTING = 1e-3;
  private static readonly STRAIGHT_RATE = 0.02;
  private static readonly LEVEL = 0.01;

  private readonly config: BoneSteeringConfig;
  private readonly spine: readonly SteeredBone[];
  private readonly head: readonly SteeredBone[];
  private readonly tail: readonly SteeredBone[];
  private readonly turn: THREE.Quaternion;
  private spineYaw: number;
  private spineRoll: number;
  private headYaw: number;
  private tailYaw: number;

  public constructor(model: THREE.Object3D, config: BoneSteeringConfig) {
    this.config = config;
    model.updateMatrixWorld(true);
    const toModel = model.matrixWorld.clone().invert();
    this.spine = BoneSteering.collect(model, toModel, config.spine);
    this.head = BoneSteering.collect(model, toModel, config.head);
    this.tail = BoneSteering.collect(model, toModel, config.tail);
    this.turn = new THREE.Quaternion();
    this.spineYaw = 0;
    this.spineRoll = 0;
    this.headYaw = 0;
    this.tailYaw = 0;
  }

  public update(delta: number, pose: BirdPose): void {
    if (
      Math.abs(pose.turnRate) < BoneSteering.STRAIGHT_RATE &&
      Math.abs(pose.roll) < BoneSteering.LEVEL &&
      Math.abs(this.spineYaw) < BoneSteering.RESTING &&
      Math.abs(this.spineRoll) < BoneSteering.RESTING &&
      Math.abs(this.headYaw) < BoneSteering.RESTING &&
      Math.abs(this.tailYaw) < BoneSteering.RESTING
    )
      return;
    const config = this.config;
    const clamp = THREE.MathUtils.clamp;
    const ease = Math.min(delta * config.ease, 1);
    const spineYaw = clamp(
      pose.turnRate * config.spineYawPerRate,
      -config.maxSpineYaw,
      config.maxSpineYaw,
    );
    const spineRoll = clamp(
      pose.roll * config.spineRollShare,
      -config.maxSpineRoll,
      config.maxSpineRoll,
    );
    const headYaw = clamp(
      pose.turnRate * config.headYawPerRate,
      -config.maxHeadYaw,
      config.maxHeadYaw,
    );
    const tailYaw = clamp(
      -pose.turnRate * config.tailYawPerRate,
      -config.maxTailYaw,
      config.maxTailYaw,
    );
    this.spineYaw += (spineYaw - this.spineYaw) * ease;
    this.spineRoll += (spineRoll - this.spineRoll) * ease;
    this.headYaw += (headYaw - this.headYaw) * ease;
    this.tailYaw += (tailYaw - this.tailYaw) * ease;

    for (const bone of this.spine)
      this.bend(bone, this.spineYaw, this.spineRoll);
    const lean = pose.roll + this.spineRoll * this.spine.length;
    const level = (-lean * config.headLevel) / Math.max(1, this.head.length);
    for (const bone of this.head) this.bend(bone, this.headYaw, level);
    const count = this.tail.length;
    for (const [index, bone] of this.tail.entries())
      this.bend(bone, (this.tailYaw * (index + 1)) / count, 0);
  }

  private bend(steered: SteeredBone, yaw: number, roll: number): void {
    const { bone, yawAxis, rollAxis } = steered;
    bone.quaternion.multiply(this.turn.setFromAxisAngle(yawAxis, yaw));
    bone.quaternion.multiply(this.turn.setFromAxisAngle(rollAxis, roll));
  }

  private static collect(
    model: THREE.Object3D,
    toModel: THREE.Matrix4,
    names: readonly string[],
  ): SteeredBone[] {
    const local = new THREE.Matrix4();
    const inverse = new THREE.Quaternion();
    const bones: SteeredBone[] = [];
    for (const name of names) {
      const bone = model.getObjectByName(name);
      if (!bone) continue;
      local.multiplyMatrices(toModel, bone.matrixWorld);
      inverse.setFromRotationMatrix(local).invert();
      bones.push({
        bone,
        yawAxis: new THREE.Vector3(0, 1, 0)
          .applyQuaternion(inverse)
          .normalize(),
        rollAxis: new THREE.Vector3(0, 0, 1)
          .applyQuaternion(inverse)
          .normalize(),
      });
    }
    return bones;
  }
}
