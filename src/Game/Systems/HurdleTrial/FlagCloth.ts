import * as THREE from 'three';
import { HURDLE_TRIAL } from '../../../Config/hurdleTrial';

export default class FlagCloth {
  private readonly art: CanvasImageSource;
  private readonly context: CanvasRenderingContext2D;
  private best: number | null; // s
  private isDestroyed: boolean;

  public readonly texture: THREE.CanvasTexture;
  public readonly plate: THREE.IUniform<THREE.Vector2>; // middle and half width along u

  public constructor(source: THREE.Texture) {
    const { size, middle } = HURDLE_TRIAL.plate;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('The finish flag needs a 2D canvas');
    this.art = source.image as CanvasImageSource;
    this.context = context;
    this.best = null;
    this.isDestroyed = false;
    this.texture = FlagCloth.createTexture(canvas, source);
    this.plate = { value: new THREE.Vector2(middle, 0) };
    this.redraw();
    this.setFont();
  }

  public show(best: number | null): void {
    if (best === this.best) return;
    this.best = best;
    this.redraw();
  }

  public destroy(): void {
    this.isDestroyed = true;
    this.texture.dispose();
  }

  private setFont(): void {
    document.fonts
      .load(HURDLE_TRIAL.plate.font)
      .then(this.redraw)
      .catch(console.error);
  }

  private readonly redraw = (): void => {
    if (this.isDestroyed) return;
    const { size, halfWidth } = HURDLE_TRIAL.plate;
    this.context.drawImage(this.art, 0, 0, size, size);
    this.plate.value.y = this.best === null ? 0 : halfWidth;
    if (this.best !== null) this.drawPlate(this.best);
    this.texture.needsUpdate = true;
  };

  private drawPlate(best: number): void {
    const { context } = this;
    const { size, stretch, middle, halfWidth, halfHeight, border } =
      HURDLE_TRIAL.plate;
    const { colors, font, timeFont, title, titleY, timeY } = HURDLE_TRIAL.plate;
    const width = halfWidth * size * stretch;
    const height = halfHeight * size;
    context.save();
    context.translate(middle * size, size / 2);
    context.scale(1 / stretch, 1);
    context.fillStyle = colors.edge;
    context.fillRect(-width, -height, width * 2, height * 2);
    context.fillStyle = colors.ground;
    context.fillRect(
      border - width,
      border - height,
      (width - border) * 2,
      (height - border) * 2,
    );
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.font = font;
    context.fillStyle = colors.edge;
    context.fillText(title, 0, height * titleY);
    const time = best.toFixed(1);
    const unitWidth = context.measureText('s').width;
    context.font = timeFont;
    const timeWidth = context.measureText(time).width;
    const left = -(timeWidth + unitWidth) / 2;
    context.textAlign = 'left';
    context.textBaseline = 'alphabetic';
    context.fillStyle = colors.time;
    context.fillText(time, left, height * timeY);
    context.font = font;
    context.fillText('s', left + timeWidth, height * timeY);
    context.restore();
  }

  private static createTexture(
    canvas: HTMLCanvasElement,
    source: THREE.Texture,
  ): THREE.CanvasTexture {
    const texture = new THREE.CanvasTexture(canvas);
    texture.flipY = source.flipY;
    texture.colorSpace = source.colorSpace;
    texture.anisotropy = 8;
    return texture;
  }
}
