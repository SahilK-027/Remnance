import './mazeMap.scss';
import { MAZE } from '../../../Config/maze';
import { SHRINE_HUD } from '../../../Config/shrineHud';
import type { MazeLamp, MazeLayout } from '../../../Types/maze';
import type { MazeMapView } from '../../../Types/shrineHud';
import { elementFromTemplate, templatePart } from '../../Utils/template';
import type HudStack from '../Hud/HudStack';
import template from './mazeMap.html?raw';

export default class MazeMap {
  private static readonly SVG = 'http://www.w3.org/2000/svg';
  private static readonly LAMP = 0.08; // cells, lantern dot radius
  private static readonly LAMP_HALO = 0.2; // cells
  private static readonly HEART = 0.5; // cells, button disc radius
  private static readonly HEART_CORE = 0.2; // cells
  private static readonly MIN_MOVE = 0.003; // cells Inyo moves before the arrow is redrawn
  private static readonly MIN_TURN = 0.01; // rad

  private readonly element: HTMLElement;
  private readonly note: HTMLElement;
  private readonly drawing: SVGSVGElement;
  private readonly ground: SVGRectElement;
  private readonly walls: SVGPathElement;
  private readonly lamps: SVGGElement;
  private readonly heart: SVGCircleElement;
  private readonly heartCore: SVGCircleElement;
  private readonly you: SVGGElement;
  private readonly stack: HudStack;
  private version: number; // layout drawn, -1 before the first
  private shownX: number;
  private shownY: number;
  private shownHeading: number;

  public constructor(stack: HudStack) {
    this.element = elementFromTemplate(template, 'MazeMap');
    this.note = templatePart(
      this.element,
      '.maze-map-note',
      HTMLElement,
      'MazeMap',
    );
    this.drawing = templatePart(
      this.element,
      '.maze-map-drawing',
      SVGSVGElement,
      'MazeMap',
    );
    this.ground = templatePart(
      this.element,
      '.maze-map-ground',
      SVGRectElement,
      'MazeMap',
    );
    this.walls = templatePart(
      this.element,
      '.maze-map-walls',
      SVGPathElement,
      'MazeMap',
    );
    this.lamps = templatePart(
      this.element,
      '.maze-map-lamps',
      SVGGElement,
      'MazeMap',
    );
    this.heart = templatePart(
      this.element,
      '.maze-map-heart',
      SVGCircleElement,
      'MazeMap',
    );
    this.heartCore = templatePart(
      this.element,
      '.maze-map-heart-core',
      SVGCircleElement,
      'MazeMap',
    );
    this.you = templatePart(
      this.element,
      '.maze-map-you',
      SVGGElement,
      'MazeMap',
    );
    this.version = -1;
    this.shownX = Number.NaN;
    this.shownY = Number.NaN;
    this.shownHeading = Number.NaN;
    this.stack = stack;
    stack.add(this.element);
  }

  public show(view: MazeMapView | null, heading: number): void {
    const isShown = view !== null && view.isInside && view.isOpen;
    this.stack.setVisible(this.element, isShown);
    if (!view || !isShown) return;
    if (view.version !== this.version) this.build(view.layout, view.version);
    if (this.note.textContent !== view.note) this.note.textContent = view.note;
    this.place(view.column, view.layout.cells - view.row, heading);
  }

  public destroy(): void {
    this.element.remove();
  }

  private build(layout: MazeLayout, version: number): void {
    this.version = version;
    const { cells } = layout;
    const pad = SHRINE_HUD.mazePad;
    const side = cells + pad * 2;
    this.drawing.setAttribute(
      'viewBox',
      `${String(-pad)} ${String(-pad)} ${String(side)} ${String(side)}`,
    );
    this.ground.setAttribute('width', String(cells));
    this.ground.setAttribute('height', String(cells));
    this.walls.setAttribute('d', MazeMap.wallPath(layout));
    this.walls.setAttribute(
      'stroke-width',
      String(MAZE.wallThickness / MAZE.cell),
    );
    const middle = cells / 2;
    for (const [circle, radius] of [
      [this.heart, MazeMap.HEART],
      [this.heartCore, MazeMap.HEART_CORE],
    ] as const) {
      circle.setAttribute('cx', String(middle));
      circle.setAttribute('cy', String(middle));
      circle.setAttribute('r', String(radius));
    }
    this.lamps.replaceChildren(
      ...layout.lamps.flatMap((lamp) => MazeMap.lampDots(lamp, cells)),
    );
    this.shownX = Number.NaN;
  }

  private place(x: number, y: number, heading: number): void {
    if (
      Math.abs(x - this.shownX) < MazeMap.MIN_MOVE &&
      Math.abs(y - this.shownY) < MazeMap.MIN_MOVE &&
      Math.abs(heading - this.shownHeading) < MazeMap.MIN_TURN
    )
      return;
    this.shownX = x;
    this.shownY = y;
    this.shownHeading = heading;
    const degrees = (heading * 180) / Math.PI;
    this.you.setAttribute(
      'transform',
      `translate(${x.toFixed(3)} ${y.toFixed(3)}) rotate(${degrees.toFixed(1)}) scale(${String(SHRINE_HUD.mazeYou)})`,
    );
  }

  private static wallPath(layout: MazeLayout): string {
    const { cells, east, north } = layout;
    const trim = MAZE.wallThickness / MAZE.cell / 2;
    const gate = Math.floor(cells / 2);
    const lines: string[] = [];
    const line = (x1: number, y1: number, x2: number, y2: number): void => {
      lines.push(`M${String(x1)} ${String(y1)}L${String(x2)} ${String(y2)}`);
    };
    for (let column = 0; column < cells; column++) {
      for (let row = 0; row < cells; row++) {
        const index = column * cells + row;
        const top = cells - row;
        if (column < cells - 1 && east[index])
          line(column + 1, top - trim, column + 1, top - 1 + trim);
        if (row < cells - 1 && north[index])
          line(column + trim, top - 1, column + 1 - trim, top - 1);
      }
    }
    for (let step = 0; step < cells; step++) {
      if (step === gate) continue;
      line(step, 0, step + 1, 0);
      line(step, cells, step + 1, cells);
      line(0, step, 0, step + 1);
      line(cells, step, cells, step + 1);
    }
    return lines.join('');
  }

  private static lampDots(lamp: MazeLamp, cells: number): SVGCircleElement[] {
    const reach = 0.5 - MAZE.lamp.clear / MAZE.cell;
    const x = lamp.cell.column + 0.5 + lamp.column * reach;
    const y = cells - (lamp.cell.row + 0.5 + lamp.row * reach);
    return [
      MazeMap.dot(x, y, MazeMap.LAMP_HALO, 'halo'),
      MazeMap.dot(x, y, MazeMap.LAMP, 'flame'),
    ];
  }

  private static dot(
    x: number,
    y: number,
    radius: number,
    kind: string,
  ): SVGCircleElement {
    const circle = document.createElementNS(MazeMap.SVG, 'circle');
    circle.setAttribute('cx', x.toFixed(3));
    circle.setAttribute('cy', y.toFixed(3));
    circle.setAttribute('r', String(radius));
    circle.classList.add(kind);
    return circle;
  }
}
