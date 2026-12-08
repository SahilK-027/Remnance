import './pathMap.scss';
import type { PathCell } from '../../../Types/rememberedPath';
import type { PathMapView } from '../../../Types/shrineHud';
import { elementFromTemplate } from '../../Utils/template';
import type HudStack from '../Hud/HudStack';
import template from './pathMap.html?raw';

export default class PathMap {
  private static readonly GAP = 0.18; // of a cell, between two tiles
  private static readonly PAD = 0.3; // of a cell, round the grid
  private static readonly RADIUS = 0.14; // of a cell, tile corners
  private static readonly MAX_DPR = 2;
  private static readonly COLORS = {
    stepped: 'rgba(60, 170, 235, 0.55)',
    steppedEdge: 'rgba(120, 220, 255, 0.9)',
    idle: 'rgba(255, 170, 70, 0.07)',
    idleEdge: 'rgba(255, 160, 60, 0.32)',
    route: 'rgba(200, 248, 255, 0.85)',
    glow: 'rgba(110, 225, 255, 1)',
    lit: 'rgba(205, 250, 255, 0.92)',
    end: 'rgba(255, 226, 150, 0.95)',
    endGlow: 'rgba(255, 210, 100, 1)',
    start: 'rgba(10, 40, 60, 0.9)',
    you: 'rgba(255, 255, 255, 0.9)',
  };

  private readonly element: HTMLElement;
  private readonly canvas: HTMLCanvasElement;
  private readonly context: CanvasRenderingContext2D;
  private readonly stack: HudStack;
  private readonly observer: ResizeObserver;
  private width: number; // css px
  private height: number; // css px
  private elapsed: number; // s, drives the pulse on Inyo's tile

  public constructor(stack: HudStack) {
    this.element = elementFromTemplate(template, 'PathMap');
    const canvas = this.element.querySelector('.path-map-canvas');
    const context =
      canvas instanceof HTMLCanvasElement ? canvas.getContext('2d') : null;
    if (!(canvas instanceof HTMLCanvasElement) || !context) {
      throw new Error('PathMap template is missing its canvas');
    }
    this.canvas = canvas;
    this.context = context;
    this.width = 0;
    this.height = 0;
    this.elapsed = 0;
    this.observer = new ResizeObserver(this.measure);
    this.observer.observe(canvas);
    this.stack = stack;
    stack.add(this.element);
  }

  public show(view: PathMapView | null, delta: number): void {
    this.stack.setVisible(this.element, view !== null);
    if (!view) return;
    this.elapsed += delta;
    this.element.style.setProperty('--cols', String(view.cols));
    this.element.style.setProperty('--rows', String(view.rows));
    if (this.width > 0) this.draw(view);
  }

  public destroy(): void {
    this.observer.disconnect();
    this.element.remove();
  }

  private draw(view: PathMapView): void {
    const { context, width, height } = this;
    const dpr = Math.min(PathMap.MAX_DPR, window.devicePixelRatio || 1);
    const pixelWidth = Math.round(width * dpr);
    const pixelHeight = Math.round(height * dpr);
    if (this.canvas.width !== pixelWidth) this.canvas.width = pixelWidth;
    if (this.canvas.height !== pixelHeight) this.canvas.height = pixelHeight;
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    context.clearRect(0, 0, width, height);
    const pitch = Math.min(
      width / (view.cols + PathMap.PAD * 2),
      height / (view.rows + PathMap.PAD * 2),
    );
    this.drawTiles(view, pitch);
    this.drawRoute(view, pitch);
    this.drawYou(view, pitch);
  }

  private drawTiles(view: PathMapView, pitch: number): void {
    const { context } = this;
    const colors = PathMap.COLORS;
    const size = pitch * (1 - PathMap.GAP);
    context.lineWidth = 1.2;
    for (let row = 0; row < view.rows; row++) {
      for (let col = 0; col < view.cols; col++) {
        const isStepped = view.isStepped({ col, row });
        context.fillStyle = isStepped ? colors.stepped : colors.idle;
        context.strokeStyle = isStepped ? colors.steppedEdge : colors.idleEdge;
        this.tile(view, { col, row }, pitch, size);
        context.fill();
        context.stroke();
      }
    }
  }

  private drawRoute(view: PathMapView, pitch: number): void {
    const { context } = this;
    const colors = PathMap.COLORS;
    context.lineJoin = 'round';
    context.lineCap = 'round';
    context.strokeStyle = colors.route;
    context.lineWidth = pitch * 0.15;
    context.shadowColor = colors.glow;
    context.shadowBlur = pitch * 0.4;
    context.beginPath();
    let isDrawing = false;
    for (const [index, cell] of view.path.entries()) {
      if (view.shown[index] !== 1) {
        isDrawing = false;
        continue;
      }
      const x = this.centreX(cell, pitch);
      const y = this.centreY(view, cell, pitch);
      if (isDrawing) context.lineTo(x, y);
      else context.moveTo(x, y);
      isDrawing = true;
    }
    context.stroke();
    const size = pitch * (1 - PathMap.GAP) - 2;
    const last = view.path.length - 1;
    for (const [index, cell] of view.path.entries()) {
      if (view.shown[index] !== 1) continue;
      context.fillStyle = index === last ? colors.end : colors.lit;
      context.shadowColor = index === last ? colors.endGlow : colors.glow;
      this.tile(view, cell, pitch, size);
      context.fill();
    }
    context.shadowBlur = 0;
    const start = view.path[0];
    if (!start || view.shown[0] !== 1) return;
    context.strokeStyle = colors.start;
    context.lineWidth = 2;
    context.beginPath();
    context.arc(
      this.centreX(start, pitch),
      this.centreY(view, start, pitch),
      pitch * 0.2,
      0,
      Math.PI * 2,
    );
    context.stroke();
  }

  private drawYou(view: PathMapView, pitch: number): void {
    if (view.playerCell < 0) return;
    const { context } = this;
    const cell = {
      col: view.playerCell % view.cols,
      row: Math.floor(view.playerCell / view.cols),
    };
    const pulse = 0.6 + 0.4 * Math.sin(this.elapsed * 6);
    context.globalAlpha = 0.65 + 0.35 * pulse;
    context.fillStyle = PathMap.COLORS.you;
    context.shadowColor = PathMap.COLORS.you;
    context.shadowBlur = pitch * 0.35;
    context.beginPath();
    context.arc(
      this.centreX(cell, pitch),
      this.centreY(view, cell, pitch),
      pitch * (0.15 + 0.05 * pulse),
      0,
      Math.PI * 2,
    );
    context.fill();
    context.globalAlpha = 1;
    context.shadowBlur = 0;
  }

  private tile(
    view: PathMapView,
    cell: PathCell,
    pitch: number,
    size: number,
  ): void {
    const x = this.centreX(cell, pitch) - size / 2;
    const y = this.centreY(view, cell, pitch) - size / 2;
    this.context.beginPath();
    this.context.roundRect(x, y, size, size, pitch * PathMap.RADIUS);
  }

  private centreX(cell: PathCell, pitch: number): number {
    return (PathMap.PAD + cell.col + 0.5) * pitch;
  }

  private centreY(view: PathMapView, cell: PathCell, pitch: number): number {
    return (PathMap.PAD + view.rows - 1 - cell.row + 0.5) * pitch;
  }

  private readonly measure = (): void => {
    this.width = this.canvas.clientWidth;
    this.height = this.canvas.clientHeight;
  };
}
