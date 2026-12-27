import * as THREE from 'three';

export default class PlayerMotion {
  private static readonly TELEPORT = 60;
  private static readonly SMOOTHING = 8;

  private readonly previous: THREE.Vector3;
  private readonly step: THREE.Vector3;
  private hasPrevious: boolean;

  public readonly velocity: THREE.Vector3;
  public speed: number;

  public constructor() {
    this.previous = new THREE.Vector3();
    this.step = new THREE.Vector3();
    this.velocity = new THREE.Vector3();
    this.hasPrevious = false;
    this.speed = 0;
  }

  public update(position: THREE.Vector3, delta: number): void {
    if (delta <= 0) return;
    if (!this.hasPrevious) {
      this.previous.copy(position);
      this.hasPrevious = true;
      return;
    }
    this.step.copy(position).sub(this.previous).divideScalar(delta);
    const instant = this.step.length();
    if (instant > PlayerMotion.TELEPORT) this.step.set(0, 0, 0);
    this.previous.copy(position);
    const capped = instant > PlayerMotion.TELEPORT ? 0 : instant;
    const share = Math.min(delta * PlayerMotion.SMOOTHING, 1);
    this.speed += (capped - this.speed) * share;
    this.velocity.lerp(this.step, share);
  }

  public reset(): void {
    this.hasPrevious = false;
    this.speed = 0;
    this.velocity.set(0, 0, 0);
  }
}
