import * as THREE from 'three';
import { KIRO } from '../../../Config/kiro';
import type { KiroPreyKind } from '../../../Types/kiro';

export default class HuntMark {
  private static readonly RENDER_ORDER = 999;

  private readonly sprite: THREE.Sprite;
  private readonly material: THREE.SpriteMaterial;
  private readonly seenTexture: THREE.Texture;
  private readonly chaseTexture: THREE.Texture;
  private readonly camera: THREE.PerspectiveCamera;
  private time: number; // s the mark has been up, drives bob and pulse

  public constructor(
    parent: THREE.Object3D,
    seenTexture: THREE.Texture,
    chaseTexture: THREE.Texture,
    camera: THREE.PerspectiveCamera,
  ) {
    this.camera = camera;
    this.seenTexture = seenTexture;
    this.chaseTexture = chaseTexture;
    this.time = 0;
    this.material = new THREE.SpriteMaterial({
      map: seenTexture,
      sizeAttenuation: false,
      depthTest: false,
      depthWrite: false,
      transparent: true,
      fog: false,
    });
    this.sprite = new THREE.Sprite(this.material);
    this.sprite.center.set(0.5, 0);
    this.sprite.renderOrder = HuntMark.RENDER_ORDER;
    this.sprite.frustumCulled = false;
    this.sprite.visible = false;
    parent.add(this.sprite);
  }

  public get isVisible(): boolean {
    return this.sprite.visible;
  }

  public update(delta: number): void {
    this.time = this.sprite.visible ? this.time + delta : 0;
  }

  public show(
    x: number,
    y: number,
    z: number,
    kind: KiroPreyKind,
    isChasing: boolean,
  ): void {
    const { markSize, markLift, bob, pulse } = KIRO.hunt.mark;
    const wave = Math.sin(this.time * bob.speed * Math.PI * 2);
    const grow = isChasing
      ? 1 +
        pulse.size *
          (0.5 + 0.5 * Math.sin(this.time * pulse.speed * Math.PI * 2))
      : 1;
    const screen = 2 * Math.tan(THREE.MathUtils.degToRad(this.camera.fov) / 2);
    this.sprite.scale.setScalar(markSize * screen * grow);
    this.sprite.position.set(x, y + markLift[kind] + wave * bob.height, z);
    const texture = isChasing ? this.chaseTexture : this.seenTexture;
    if (this.material.map !== texture) {
      this.material.map = texture;
      this.material.needsUpdate = true;
    }
    this.sprite.visible = true;
  }

  public hide(): void {
    this.sprite.visible = false;
  }

  public destroy(): void {
    this.sprite.removeFromParent();
    this.material.dispose();
  }
}
