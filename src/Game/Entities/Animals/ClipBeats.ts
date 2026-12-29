import type * as THREE from 'three';

export default class ClipBeats {
  private action: THREE.AnimationAction | null;
  private time: number;

  public constructor() {
    this.action = null;
    this.time = 0;
  }

  public hasPassed(
    action: THREE.AnimationAction,
    beats: readonly number[],
  ): boolean {
    const isSame = action === this.action;
    const before = this.time;
    const now = action.time;
    this.action = action;
    this.time = now;
    if (!isSame) return false;
    return now < before
      ? beats.some((beat) => beat > before || beat <= now)
      : beats.some((beat) => beat > before && beat <= now);
  }
}
