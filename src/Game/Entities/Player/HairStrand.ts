import * as THREE from 'three';
import { PLAYER_HAIR } from '../../../Config/playerHair';
import type { HairAir, HairSpringConfig } from '../../../Types/playerHair';

export default class HairStrand {
  private readonly side: number; // 1 left, -1 right, 0 hair with no side
  private readonly seed: number;
  private readonly mid: THREE.Vector3;
  private readonly midVelocity: THREE.Vector3;
  private readonly tip: THREE.Vector3;
  private readonly tipVelocity: THREE.Vector3;
  private readonly force: THREE.Vector3;
  private readonly rest: THREE.Vector3; // where the spring being moved settles
  private readonly down: THREE.Vector3;
  private readonly inverse: THREE.Quaternion;

  public readonly midOffset: THREE.Vector3; // in her rest pose
  public readonly tipOffset: THREE.Vector3;

  public constructor(side: number, seed: number) {
    this.side = side;
    this.seed = seed;
    this.mid = new THREE.Vector3();
    this.midVelocity = new THREE.Vector3();
    this.tip = new THREE.Vector3();
    this.tipVelocity = new THREE.Vector3();
    this.force = new THREE.Vector3();
    this.rest = new THREE.Vector3();
    this.down = new THREE.Vector3();
    this.inverse = new THREE.Quaternion();
    this.midOffset = new THREE.Vector3();
    this.tipOffset = new THREE.Vector3();
  }

  public update(air: HairAir, delta: number): void {
    this.setForce(air);
    const { mid, tip, stepTime, tipLead } = PLAYER_HAIR;
    const steps = Math.ceil(delta / stepTime);
    const step = delta / steps;
    for (let i = 0; i < steps; i++) {
      this.rest.set(0, 0, 0);
      this.swing(this.mid, this.midVelocity, mid, step);
      this.rest.copy(this.mid).multiplyScalar(tipLead);
      this.swing(this.tip, this.tipVelocity, tip, step);
    }
    this.place(this.mid, this.midOffset, mid, air.turn);
    this.place(this.tip, this.tipOffset, tip, air.turn);
  }

  private setForce({ velocity, pull, breeze, turn, time }: HairAir): void {
    const { drag, weight, breeze: blow, gust: push } = PLAYER_HAIR;
    const gust = this.gust(time);
    const cross = this.gust(time + push.crossLag);
    const speed = velocity.length();
    const strength = breeze.length();
    const { force } = this;
    force
      .copy(velocity)
      .multiplyScalar(-(1 + push.along * gust))
      .addScaledVector(breeze, blow.steady + blow.along * gust);
    force.x += cross * (push.across * speed + blow.across * strength);
    force.y += push.up * cross * speed + blow.up * gust * strength;
    force.z += push.forward * gust * speed;
    force.multiplyScalar(drag).add(pull);

    const down = this.down.set(0, -1, 0).applyQuaternion(turn);
    force.x -= down.x * weight;
    force.y -= (1 + down.y) * weight;
    force.z -= down.z * weight;
  }

  private gust(time: number): number {
    let sum = 0;
    let phase = this.seed;
    for (const { rate, share } of PLAYER_HAIR.gust.waves) {
      sum += share * Math.sin(time * rate * Math.PI * 2 + phase);
      phase = phase * 1.7 + 1.1;
    }
    return sum;
  }

  private swing(
    offset: THREE.Vector3,
    velocity: THREE.Vector3,
    { stiffness, damping }: HairSpringConfig,
    step: number,
  ): void {
    velocity.multiplyScalar(1 - damping * step);
    velocity.addScaledVector(offset, -stiffness * step);
    velocity.addScaledVector(this.rest, stiffness * step);
    velocity.addScaledVector(this.force, step);
    offset.addScaledVector(velocity, step);
  }

  private place(
    offset: THREE.Vector3,
    out: THREE.Vector3,
    { reach, inward, sag }: HairSpringConfig,
    turn: THREE.Quaternion,
  ): void {
    const { side } = this;
    const { upShare } = PLAYER_HAIR;
    out.copy(offset).applyQuaternion(this.inverse.copy(turn).invert());
    out.x += side * upShare * Math.max(out.y, 0);
    out.y *= upShare;
    out.multiplyScalar(reach / Math.sqrt(reach * reach + out.lengthSq()));
    const outward = out.x * side;
    if (outward < 0) out.x = side * inward * Math.tanh(outward / inward);
    out.y += (out.x * out.x + out.z * out.z) / (2 * sag);
  }
}
