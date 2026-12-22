import * as THREE from 'three';

export default class PlayerMotion {
  private static readonly TELEPORT = 60;
  private static readonly SMOOTHING = 8;

  private readonly previous: THREE.Vector3;
  private hasPrevious: boolean;

  public speed: number;

  public constructor() {
    this.previous = new THREE.Vector3();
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
    const instant = this.previous.distanceTo(position) / delta;
    this.previous.copy(position);
    const capped = instant > PlayerMotion.TELEPORT ? 0 : instant;
    this.speed +=
      (capped - this.speed) * Math.min(delta * PlayerMotion.SMOOTHING, 1);
  }

  public reset(): void {
    this.hasPrevious = false;
    this.speed = 0;
  }
}
