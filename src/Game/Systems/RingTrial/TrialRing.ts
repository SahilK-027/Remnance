import * as THREE from 'three';
import { RING_TRIAL } from '../../../Config/ringTrial';
import type { TrialRingSpot } from '../../../Types/ringTrial';

export default class TrialRing {
  private static readonly UP = new THREE.Vector3(0, 1, 0);

  private readonly spot: TrialRingSpot;
  private readonly index: number;
  private readonly normal: THREE.Vector3; // through the hole
  private readonly centre: THREE.Vector3; // of the hole, with the bob
  private readonly turn: THREE.Quaternion;
  private readonly size: THREE.Vector3;
  private ringPresence: number; // 0 gone, 1 there
  private scale: number; // share of the full size, 0 hidden
  private yaw: number; // rad, with the spin as it goes
  private ringGlow: number; // emissive intensity

  public isTaken: boolean;

  public constructor(spot: TrialRingSpot, index: number) {
    this.spot = spot;
    this.index = index;
    this.normal = new THREE.Vector3(Math.sin(spot.yaw), 0, Math.cos(spot.yaw));
    this.centre = new THREE.Vector3(spot.x, spot.y, spot.z);
    this.turn = new THREE.Quaternion();
    this.size = new THREE.Vector3();
    this.ringPresence = 1;
    this.scale = 1;
    this.yaw = spot.yaw;
    this.ringGlow = 0;
    this.isTaken = false;
  }

  public get presence(): number {
    return this.ringPresence;
  }

  public get glow(): number {
    return this.ringGlow;
  }

  public vanish(): void {
    this.isTaken = true;
    this.ringPresence = 0;
    this.scale = 0;
    this.ringGlow = 0;
  }

  public isPassed(from: THREE.Vector3, to: THREE.Vector3): boolean {
    const { normal, centre } = this;
    const before = TrialRing.along(from, centre, normal);
    const after = TrialRing.along(to, centre, normal);
    if (before === after || before * after > 0) return false;
    const share = before / (before - after);
    const x = from.x + (to.x - from.x) * share - centre.x;
    const y = from.y + (to.y - from.y) * share - centre.y;
    const z = from.z + (to.z - from.z) * share - centre.z;
    return (
      Math.hypot(x, y, z) <= RING_TRIAL.holeRadius + RING_TRIAL.catchMargin
    );
  }

  public compose(matrix: THREE.Matrix4): THREE.Matrix4 {
    this.turn.setFromAxisAngle(TrialRing.UP, this.yaw);
    this.size.setScalar(this.scale * RING_TRIAL.holeRadius);
    return matrix.compose(this.centre, this.turn, this.size);
  }

  public update(delta: number, time: number): void {
    const { take, returnTime, bob } = RING_TRIAL;
    this.ringPresence = THREE.MathUtils.clamp(
      this.ringPresence +
        (this.isTaken ? -delta / take.time : delta / returnTime),
      0,
      1,
    );
    const gone = this.isTaken ? 1 - this.ringPresence : 0;
    const size = this.isTaken
      ? THREE.MathUtils.lerp(1, take.swell, Math.min(1, gone * 4)) *
        (1 - THREE.MathUtils.smoothstep(gone, 0.3, 1))
      : THREE.MathUtils.smoothstep(this.ringPresence, 0, 1);
    this.scale = size > 0.001 ? size : 0;
    this.yaw = this.spot.yaw + take.spin * gone * gone;
    this.ringGlow = take.glow * Math.sin(gone * Math.PI);
    this.centre.y =
      this.spot.y +
      bob.height * Math.sin((time / bob.period) * Math.PI * 2 + this.index);
  }

  private static along(
    point: THREE.Vector3,
    centre: THREE.Vector3,
    normal: THREE.Vector3,
  ): number {
    return (
      (point.x - centre.x) * normal.x +
      (point.y - centre.y) * normal.y +
      (point.z - centre.z) * normal.z
    );
  }
}
