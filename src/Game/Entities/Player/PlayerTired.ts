import * as THREE from 'three';
import { PLAYER } from '../../../Config/player';
import type { TiredBend } from '../../../Types/player';

interface TiredBone {
  readonly bone: THREE.Object3D;
  readonly base: THREE.Quaternion; // what the mixer left, put back before it runs again
  readonly stand: TiredBend;
  readonly move: TiredBend;
  readonly heave: TiredBend;
}

export default class PlayerTired {
  private readonly bones: readonly TiredBone[];
  private readonly turn: THREE.Quaternion;
  private readonly angles: THREE.Euler;
  private share: number;
  private standing: number; // 0 the moving pose to 1 the standing one
  private time: number;
  private isApplied: boolean;

  public isTired: boolean;
  public isStanding: boolean;

  public constructor(root: THREE.Object3D) {
    this.bones = PLAYER.tired.bones.map(({ name, ...bends }) => {
      const bone = root.getObjectByName(name);
      if (!bone) throw new Error(`Inyo bone "${name}" is missing`);
      return { bone, base: bone.quaternion.clone(), ...bends };
    });
    this.turn = new THREE.Quaternion();
    this.angles = new THREE.Euler();
    this.share = 0;
    this.standing = 0;
    this.time = 0;
    this.isApplied = false;
    this.isTired = false;
    this.isStanding = false;
  }

  public restore(): void {
    if (!this.isApplied) return;
    this.isApplied = false;
    for (const { bone, base } of this.bones) bone.quaternion.copy(base);
  }

  public apply(delta: number): void {
    this.ease(delta);
    if (this.share < PLAYER.tired.shown) {
      this.time = 0;
      return;
    }
    this.isApplied = true;
    this.time += delta;
    const air = this.air();
    const { lerp } = THREE.MathUtils;
    for (const { bone, base, stand, move, heave } of this.bones) {
      base.copy(bone.quaternion);
      const x = lerp(move[0], stand[0], this.standing) + heave[0] * air;
      const z = lerp(move[1], stand[1], this.standing) + heave[1] * air;
      this.angles.set(x * this.share, 0, z * this.share);
      this.turn.setFromEuler(this.angles);
      bone.quaternion.multiply(this.turn);
    }
  }

  private ease(delta: number): void {
    const { inRate, outRate, settle } = PLAYER.tired;
    const { damp } = THREE.MathUtils;
    this.share = damp(
      this.share,
      this.isTired ? 1 : 0,
      this.isTired ? inRate : outRate,
      delta,
    );
    this.standing = damp(this.standing, this.isStanding ? 1 : 0, settle, delta);
  }

  private air(): number {
    const { breath, inhale } = PLAYER.tired;
    const phase = (this.time / breath) % 1;
    const { smoothstep } = THREE.MathUtils;
    return phase < inhale
      ? smoothstep(phase, 0, inhale)
      : 1 - smoothstep(phase, inhale, 1);
  }
}
