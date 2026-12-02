import * as THREE from 'three';
import type { TurnBendConfig } from '../../../Types/animals';
import { shortestAngle } from '../../Utils/angle';

interface BentBone {
  readonly bone: THREE.Object3D;
  readonly axis: THREE.Vector3; // model up in the bone's animated frame
  readonly posed: THREE.Quaternion; // rotation the mixer last left, before the bend
  readonly bent: THREE.Quaternion; // rotation after the bend, still there when no clip track moved the bone
  readonly turn: number;
  readonly look: number;
}

export default class TurnBend {
  private static readonly MAX_JUMP = 0.6; // rad of yaw in one update that is a teleport, not a turn
  private static readonly MIN_BEND = 1e-4; // rad

  private readonly model: THREE.Object3D;
  private readonly config: TurnBendConfig;
  private readonly bones: BentBone[];
  private readonly modelInverse: THREE.Matrix4;
  private readonly boneMatrix: THREE.Matrix4;
  private readonly rotation: THREE.Quaternion;
  private readonly position: THREE.Vector3;
  private readonly scale: THREE.Vector3;
  private readonly bend: THREE.Quaternion;
  private lastYaw: number;
  private rate: number; // rad/s of body turn, smoothed
  private look: number; // rad the head is turned, smoothed

  public constructor(model: THREE.Object3D, config: TurnBendConfig) {
    this.model = model;
    this.config = config;
    this.bones = [];
    this.modelInverse = new THREE.Matrix4();
    this.boneMatrix = new THREE.Matrix4();
    this.rotation = new THREE.Quaternion();
    this.position = new THREE.Vector3();
    this.scale = new THREE.Vector3();
    this.bend = new THREE.Quaternion();
    this.lastYaw = Number.NaN;
    this.rate = 0;
    this.look = 0;
    this.setBones();
  }

  public reset(): void {
    this.lastYaw = Number.NaN;
    this.rate = 0;
    this.look = 0;
  }

  public update(delta: number, yaw: number, look: number, turnShare = 1): void {
    if (delta <= 0 || this.bones.length === 0) return;
    const { config } = this;
    let rate = 0;
    if (Number.isFinite(this.lastYaw)) {
      const turned = shortestAngle(this.lastYaw, yaw);
      if (Math.abs(turned) < TurnBend.MAX_JUMP) {
        rate = (turned / delta) * turnShare;
      }
    }
    this.lastYaw = yaw;
    this.rate += (rate - this.rate) * (1 - Math.exp(-delta * config.ease));
    const wantedLook = THREE.MathUtils.clamp(
      look,
      -config.maxLook,
      config.maxLook,
    );
    this.look +=
      (wantedLook - this.look) * (1 - Math.exp(-delta * config.lookEase));
    for (const entry of this.bones) {
      if (entry.bone.quaternion.equals(entry.bent)) {
        entry.bone.quaternion.copy(entry.posed);
      }
      entry.posed.copy(entry.bone.quaternion);
    }
    const amount = THREE.MathUtils.clamp(this.rate / config.fullRate, -1, 1);
    if (
      Math.abs(amount) < TurnBend.MIN_BEND &&
      Math.abs(this.look) < TurnBend.MIN_BEND
    ) {
      for (const entry of this.bones) entry.bent.copy(entry.posed);
      return;
    }
    this.model.updateMatrixWorld(true);
    this.modelInverse.copy(this.model.matrixWorld).invert();
    for (const entry of this.bones) {
      this.boneMatrix
        .multiplyMatrices(this.modelInverse, entry.bone.matrixWorld)
        .decompose(this.position, this.rotation, this.scale);
      entry.axis
        .set(0, 1, 0)
        .applyQuaternion(this.rotation.invert())
        .normalize();
    }
    for (const entry of this.bones) {
      const angle = amount * entry.turn + this.look * entry.look;
      if (Math.abs(angle) >= TurnBend.MIN_BEND) {
        entry.bone.quaternion.multiply(
          this.bend.setFromAxisAngle(entry.axis, angle),
        );
      }
      entry.bent.copy(entry.bone.quaternion);
    }
  }

  private setBones(): void {
    const all: THREE.Object3D[] = [];
    this.model.traverse((child) => {
      if (child instanceof THREE.Bone) all.push(child);
    });
    for (const { bone: pattern, turn, look } of this.config.bones) {
      const found = all.find((bone) => pattern.test(bone.name));
      if (found) {
        this.bones.push({
          bone: found,
          axis: new THREE.Vector3(),
          posed: new THREE.Quaternion(),
          bent: new THREE.Quaternion(),
          turn,
          look,
        });
      }
    }
  }
}
