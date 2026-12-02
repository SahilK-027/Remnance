import * as THREE from 'three';
import type { HealthBarConfig } from '../../../Types/animals';

interface Bar {
  readonly sprite: THREE.Sprite;
  head: THREE.Object3D | null;
}

export default class HealthBars {
  private readonly scene: THREE.Scene;
  private readonly config: HealthBarConfig;
  private readonly material: THREE.SpriteMaterial;
  private readonly bars: Map<number, Bar>;
  private readonly position: THREE.Vector3;

  public constructor(scene: THREE.Scene, config: HealthBarConfig) {
    this.scene = scene;
    this.config = config;
    this.material = new THREE.SpriteMaterial({
      color: config.color,
      fog: false,
      toneMapped: false,
      sizeAttenuation: true,
    });
    this.bars = new Map();
    this.position = new THREE.Vector3();
  }

  public set(id: number, head: THREE.Object3D | null, share: number): void {
    let bar = this.bars.get(id);
    if (!head || share <= 0 || share >= 1) {
      if (bar) bar.sprite.visible = false;
      return;
    }
    if (!bar) {
      const sprite = new THREE.Sprite(this.material);
      sprite.renderOrder = this.config.renderOrder;
      sprite.frustumCulled = false;
      this.scene.add(sprite);
      bar = { sprite, head };
      this.bars.set(id, bar);
    }
    bar.head = head;
    const { sprite } = bar;
    sprite.visible = true;
    sprite.scale.set(this.config.width * share, this.config.height, 1);
    sprite.center.set(0.5 / share, 0.5);
  }

  public update(): void {
    for (const bar of this.bars.values()) {
      if (!bar.sprite.visible || !bar.head) continue;
      bar.head.getWorldPosition(this.position);
      bar.sprite.position.set(
        this.position.x,
        this.position.y + this.config.lift,
        this.position.z,
      );
    }
  }

  public setWarmUp(isOn: boolean): void {
    this.set(-1, isOn ? this.scene : null, 0.5);
  }

  public destroy(): void {
    for (const bar of this.bars.values()) bar.sprite.removeFromParent();
    this.bars.clear();
    this.material.dispose();
  }
}
