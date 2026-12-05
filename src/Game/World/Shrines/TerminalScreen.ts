import * as THREE from 'three';
import { SHRINE_HALL } from '../../../Config/shrines';

export default class TerminalScreen {
  private static fontLoad: Promise<void> | null = null; // one load of the game font, shared by every screen and visit
  private readonly canvas: HTMLCanvasElement;
  private readonly context: CanvasRenderingContext2D;
  private readonly texture: THREE.CanvasTexture;
  private readonly material: THREE.ShaderMaterial;
  private readonly baseColor: THREE.Color; // the screen's idle tint, restored on destroy
  private readonly onFont: () => void; // redraws once the game font has loaded
  private isDestroyed: boolean;

  public constructor(material: THREE.ShaderMaterial, onFont: () => void) {
    const { canvas, fontName, fontUrl } = SHRINE_HALL.terminalScreen;
    this.material = material;
    this.onFont = onFont;
    this.baseColor = this.color.clone();
    this.canvas = document.createElement('canvas');
    this.canvas.width = canvas;
    this.canvas.height = canvas;
    const context = this.canvas.getContext('2d');
    if (!context) throw new Error('A shrine terminal needs a 2D canvas');
    this.context = context;
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.flipY = false;
    this.texture.colorSpace = THREE.NoColorSpace;
    this.setUniform('uText', this.texture);
    this.setUniform('uTextOn', 1);
    this.isDestroyed = false;
    TerminalScreen.fontLoad ??= new FontFace(fontName, `url(${fontUrl})`)
      .load()
      .then((loaded) => {
        document.fonts.add(loaded);
      });
    TerminalScreen.fontLoad
      .then(() => {
        if (!this.isDestroyed) this.onFont();
      })
      .catch(console.error);
  }

  public get color(): THREE.Color {
    return this.material.uniforms.uColor?.value as THREE.Color;
  }

  public clear(): void {
    const context = this.context;
    context.clearRect(0, 0, this.canvas.width, this.canvas.height);
    context.textAlign = 'center';
    context.fillStyle = '#ffffff';
  }

  public commit(color: number): void {
    this.texture.needsUpdate = true;
    this.color.set(color);
  }

  public ornament(y: number, halfWidth: number): void {
    const context = this.context;
    const middle = this.canvas.width / 2;
    const { lineWidth, ornamentAlpha, ornamentGap, diamond } =
      SHRINE_HALL.terminalScreen;
    context.save();
    context.strokeStyle = `rgba(255,255,255,${String(ornamentAlpha)})`;
    context.lineWidth = lineWidth;
    context.beginPath();
    context.moveTo(middle - halfWidth, y);
    context.lineTo(middle - ornamentGap, y);
    context.moveTo(middle + ornamentGap, y);
    context.lineTo(middle + halfWidth, y);
    context.stroke();
    context.translate(middle, y);
    context.rotate(Math.PI / 4);
    context.fillRect(-diamond / 2, -diamond / 2, diamond, diamond);
    context.restore();
  }

  public title(text: string, y: number, size: number): void {
    const context = this.context;
    context.save();
    context.letterSpacing = `${String(SHRINE_HALL.terminalScreen.titleSpacing)}px`;
    context.font = this.fontAt(size);
    context.fillText(text, this.canvas.width / 2, y);
    context.restore();
  }

  public line(text: string, y: number, size: number, alpha: number): void {
    const context = this.context;
    context.save();
    context.globalAlpha = alpha;
    context.letterSpacing = `${String(SHRINE_HALL.terminalScreen.lineSpacing)}px`;
    context.font = this.fontAt(size);
    const lines = this.wrap(text);
    const lead = size * SHRINE_HALL.terminalScreen.lineHeight;
    const top = y - ((lines.length - 1) * lead) / 2;
    lines.forEach((part, index) => {
      context.fillText(part, this.canvas.width / 2, top + index * lead);
    });
    context.restore();
  }

  public destroy(): void {
    this.isDestroyed = true;
    this.setUniform('uTextOn', 0);
    this.setUniform('uText', null);
    this.color.copy(this.baseColor);
    this.texture.dispose();
  }

  private setUniform(name: string, value: unknown): void {
    const uniform = this.material.uniforms[name];
    if (uniform) uniform.value = value;
  }

  private fontAt(size: number): string {
    return `${String(size)}px '${SHRINE_HALL.terminalScreen.fontName}', sans-serif`;
  }

  private wrap(text: string): string[] {
    const room = this.canvas.width * SHRINE_HALL.terminalScreen.textWidth;
    const lines: string[] = [];
    let current = '';
    for (const word of text.split(' ')) {
      const next = current ? `${current} ${word}` : word;
      if (current && this.context.measureText(next).width > room) {
        lines.push(current);
        current = word;
      } else current = next;
    }
    lines.push(current);
    return lines;
  }
}
