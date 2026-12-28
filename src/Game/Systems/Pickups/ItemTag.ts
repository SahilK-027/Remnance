import * as THREE from 'three';
import { ITEM_TAG } from '../../../Config/pickups';
import type { ItemSpot } from '../../../Types/pickups';
import type { WarmUpStage, WarmUpTarget } from '../../../Types/warmUp';

export default class ItemTag implements WarmUpTarget {
  private readonly context: CanvasRenderingContext2D;
  private readonly texture: THREE.CanvasTexture;
  private readonly material: THREE.SpriteMaterial;
  private readonly sprite: THREE.Sprite;
  private text: string;
  private isWanted: boolean; // shown since the last update

  public constructor(scene: THREE.Scene) {
    const canvas = document.createElement('canvas');
    [canvas.width, canvas.height] = ITEM_TAG.pixels;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('ItemTag needs a 2D canvas');
    this.context = context;
    this.texture = new THREE.CanvasTexture(canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.material = new THREE.SpriteMaterial({
      map: this.texture,
      opacity: 0,
      depthWrite: false,
      sizeAttenuation: false,
      fog: false,
      toneMapped: false,
    });
    this.sprite = new THREE.Sprite(this.material);
    this.sprite.name = 'ItemTag';
    this.sprite.frustumCulled = false;
    this.sprite.center.set(0.5, 0);
    this.sprite.scale.set(
      (ITEM_TAG.height * canvas.width) / canvas.height,
      ITEM_TAG.height,
      1,
    );
    this.sprite.renderOrder = ITEM_TAG.renderOrder;
    this.sprite.visible = false;
    this.text = '';
    this.isWanted = false;
    scene.add(this.sprite);
    document.fonts.load(ITEM_TAG.font).catch(console.error);
  }

  public show({ x, y, z }: ItemSpot, name: string | null): void {
    this.isWanted = true;
    this.sprite.position.set(x, y + ITEM_TAG.lift, z);
    const text = name ?? ITEM_TAG.unknown;
    if (text === this.text) return;
    this.text = text;
    this.draw(name === null ? ITEM_TAG.colors.unknown : ITEM_TAG.colors.known);
  }

  public hide(): void {
    this.sprite.visible = false;
  }

  public setWarmUp(stage: WarmUpStage): void {
    this.sprite.visible = stage !== 'off';
  }

  public update(delta: number): void {
    const step = ITEM_TAG.fadeRate * delta;
    this.material.opacity = THREE.MathUtils.clamp(
      this.material.opacity + (this.isWanted ? step : -step),
      0,
      1,
    );
    this.sprite.visible = this.material.opacity > 0;
    this.isWanted = false;
  }

  public destroy(): void {
    this.sprite.removeFromParent();
    this.material.dispose();
    this.texture.dispose();
  }

  private draw(color: string): void {
    const { context, text } = this;
    const { width, height } = context.canvas;
    const { font, padding, pointer, radius, colors } = ITEM_TAG;
    context.clearRect(0, 0, width, height);
    context.font = font;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    const plate = context.measureText(text).width + padding * 2;
    const bottom = height - pointer;
    const middle = width / 2;
    context.fillStyle = colors.plate;
    context.beginPath();
    context.roundRect(middle - plate / 2, 0, plate, bottom, radius);
    context.moveTo(middle - pointer, bottom);
    context.lineTo(middle + pointer, bottom);
    context.lineTo(middle, height);
    context.closePath();
    context.fill();
    context.fillStyle = color;
    context.fillText(text, middle, bottom / 2);
    this.texture.needsUpdate = true;
  }
}
