import * as THREE from 'three';

/** Wraps THREE.Timer so every system reads the same delta and elapsed time every frame. */
export default class Time {
  private readonly timer: THREE.Timer;

  public constructor() {
    this.timer = new THREE.Timer();
  }

  public get delta(): number {
    return this.timer.getDelta();
  }

  public get elapsed(): number {
    return this.timer.getElapsed();
  }

  public update(time: number): void {
    this.timer.update(time);
  }

  public destroy(): void {
    this.timer.dispose();
  }
}
