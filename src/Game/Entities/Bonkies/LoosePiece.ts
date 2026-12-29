import * as THREE from 'three';
import { BONKIES } from '../../../Config/bonkies';

export default class LoosePiece {
  private static readonly STEP = 1 / 60;
  private static readonly MOST_STEPS = 4;
  private static readonly GRAVITY = 9.8;
  private static readonly BOUNCE_FROM = 0.7; // slower than this it does not bounce
  private static readonly LAND_FROM = 1.2; // slower than this it only touches
  private static readonly REST_TIME = 0.25;
  private static readonly MOST_SPIN = 16;

  private readonly turnStep: THREE.Quaternion;
  private readonly arm: THREE.Vector3;
  private readonly slip: THREE.Vector3;
  private readonly push: THREE.Vector3;
  private inertia: number; // of the turn, per mass
  private stillTime: number;
  private left: number; // time not simulated yet

  public readonly points: THREE.Vector3[]; // its outer corners, from the centre
  public readonly position: THREE.Vector3;
  public readonly quaternion: THREE.Quaternion;
  public readonly velocity: THREE.Vector3;
  public readonly spin: THREE.Vector3;
  public hasLanded: boolean;

  public constructor(count: number) {
    this.points = Array.from({ length: count }, () => new THREE.Vector3());
    this.position = new THREE.Vector3();
    this.quaternion = new THREE.Quaternion();
    this.velocity = new THREE.Vector3();
    this.spin = new THREE.Vector3();
    this.turnStep = new THREE.Quaternion();
    this.arm = new THREE.Vector3();
    this.slip = new THREE.Vector3();
    this.push = new THREE.Vector3();
    this.inertia = 1;
    this.stillTime = 0;
    this.left = 0;
    this.hasLanded = false;
  }

  public get isStill(): boolean {
    return this.stillTime > LoosePiece.REST_TIME;
  }

  public wake(): void {
    this.stillTime = 0;
    this.left = 0;
    this.hasLanded = false;
    let spread = 0;
    for (const point of this.points) spread += point.lengthSq();
    this.inertia = (spread / this.points.length) * 0.62 + 0.0012;
  }

  public update(delta: number, ground: number): number {
    this.left = Math.min(
      this.left + delta,
      LoosePiece.STEP * LoosePiece.MOST_STEPS,
    );
    let landing = 0;
    while (this.left >= LoosePiece.STEP) {
      this.left -= LoosePiece.STEP;
      if (!this.isStill) landing = Math.max(landing, this.step(ground));
    }
    return landing;
  }

  private step(ground: number): number {
    const { STEP, GRAVITY, LAND_FROM, MOST_SPIN } = LoosePiece;
    const { position, velocity, spin, slip } = this;
    velocity.y -= GRAVITY * STEP;
    position.addScaledVector(velocity, STEP);
    const rate = spin.length();
    if (rate > 1e-5) {
      slip.copy(spin).divideScalar(rate);
      this.turnStep.setFromAxisAngle(slip, rate * STEP);
      this.quaternion.premultiply(this.turnStep).normalize();
    }
    let depth = 0;
    let hit = 0;
    for (const point of this.points) {
      const { arm } = this;
      arm.copy(point).applyQuaternion(this.quaternion);
      const height = position.y + arm.y - ground;
      if (height >= 0) continue;
      depth = Math.min(depth, height);
      hit = Math.max(hit, this.pushBack());
    }
    if (depth < 0) {
      position.y -= depth * 0.7;
      spin.multiplyScalar(Math.exp(-5 * STEP));
      const share = Math.exp(-3 * STEP);
      velocity.x *= share;
      velocity.z *= share;
    }
    spin.clampLength(0, MOST_SPIN);
    const isResting =
      depth < 0 && velocity.lengthSq() < 0.05 && spin.lengthSq() < 0.5;
    this.stillTime = isResting ? this.stillTime + STEP : 0;
    if (this.hasLanded || hit <= LAND_FROM) return 0;
    this.hasLanded = true;
    return hit;
  }

  private pushBack(): number {
    const { arm, slip, push, velocity, spin, inertia } = this;
    const { bounce, grip } = BONKIES.shatter.fall;
    slip.copy(spin).cross(arm).add(velocity);
    if (slip.y >= 0) return 0;
    const hit = -slip.y;
    const back = hit > LoosePiece.BOUNCE_FROM ? bounce : 0;
    const share = 1 / (1 + (arm.x * arm.x + arm.z * arm.z) / inertia);
    const up = (1 + back) * hit * share;
    const speed = Math.hypot(slip.x, slip.z);
    const drag = speed > 0 ? Math.min(speed * 0.5, up * grip) / speed : 0;
    push.set(-slip.x * drag, up, -slip.z * drag);
    velocity.add(push);
    spin.add(arm.cross(push).divideScalar(inertia));
    return hit;
  }
}
