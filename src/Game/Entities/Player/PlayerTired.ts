import * as THREE from 'three';
import { PLAYER } from '../../../Config/player';

interface TiredBone {
  readonly bone: THREE.Object3D;
  readonly base: THREE.Quaternion; // what the mixer left, put back before it runs again
  readonly bend: number;
  readonly heave: number;
}

export default class PlayerTired {
  private static readonly FORWARD = new THREE.Vector3(1, 0, 0); // each spine bone's own axis that folds her forward

  private readonly bones: readonly TiredBone[];
  private readonly turn: THREE.Quaternion;
  private share: number;
  private time: number;
  private isApplied: boolean;

  public isTired: boolean;

  public constructor(root: THREE.Object3D) {
    this.bones = PLAYER.tired.bones.map(({ name, bend, heave }) => {
      const bone = root.getObjectByName(name);
      if (!bone) throw new Error(`Inyo bone "${name}" is missing`);
      return { bone, base: bone.quaternion.clone(), bend, heave };
    });
    this.turn = new THREE.Quaternion();
    this.share = 0;
    this.time = 0;
    this.isApplied = false;
    this.isTired = false;
  }

  public restore(): void {
    if (!this.isApplied) return;
    this.isApplied = false;
    for (const { bone, base } of this.bones) bone.quaternion.copy(base);
  }

  public apply(delta: number): void {
    const { shown, inRate, outRate, breath } = PLAYER.tired;
    this.share = THREE.MathUtils.damp(
      this.share,
      this.isTired ? 1 : 0,
      this.isTired ? inRate : outRate,
      delta,
    );
    if (this.share < shown) {
      this.time = 0;
      return;
    }
    this.isApplied = true;
    this.time += delta;
    const wave = Math.sin((this.time / breath) * Math.PI * 2);
    for (const { bone, base, bend, heave } of this.bones) {
      base.copy(bone.quaternion);
      this.turn.setFromAxisAngle(
        PlayerTired.FORWARD,
        (bend + heave * wave) * this.share,
      );
      bone.quaternion.multiply(this.turn);
    }
  }
}
