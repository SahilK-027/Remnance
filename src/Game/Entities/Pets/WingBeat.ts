import * as THREE from 'three';
import type { WingBeatConfig } from '../../../Types/pets';

export default class WingBeat {
  private readonly model: THREE.Object3D;
  private readonly tip: THREE.Object3D;
  private readonly swing: number;
  private readonly point: THREE.Vector3;
  private turn: number; // the highest or lowest point since the wing last changed direction
  private isUp: boolean;

  public constructor(model: THREE.Object3D, { tip, swing }: WingBeatConfig) {
    const bone = model.getObjectByName(tip);
    if (!bone) throw new Error(`The bird has no bone "${tip}"`);
    this.model = model;
    this.tip = bone;
    this.swing = swing;
    this.point = new THREE.Vector3();
    this.turn = 0;
    this.isUp = false;
  }

  public update(): boolean {
    this.tip.getWorldPosition(this.point);
    const height = this.model.worldToLocal(this.point).y;
    if (this.isUp) {
      this.turn = Math.max(this.turn, height);
      if (height > this.turn - this.swing) return false;
      this.isUp = false;
      this.turn = height;
      return true;
    }
    this.turn = Math.min(this.turn, height);
    if (height > this.turn + this.swing) {
      this.isUp = true;
      this.turn = height;
    }
    return false;
  }
}
