import './windScore.scss';
import { NOTICES } from '../../../Config/hud';
import { SHRINE_HUD } from '../../../Config/shrineHud';
import type { WindHudView } from '../../../Types/shrineHud';
import { elementFromTemplate } from '../../Utils/template';
import type HudStack from '../Hud/HudStack';
import template from './windScore.html?raw';

export default class WindScore {
  private static readonly SVG = 'http://www.w3.org/2000/svg';

  private readonly element: HTMLElement;
  private readonly points: HTMLElement;
  private readonly bar: HTMLElement;
  private readonly fill: HTMLElement;
  private readonly pass: HTMLElement;
  private readonly pipRow: HTMLElement;
  private readonly left: HTMLElement;
  private readonly count: HTMLElement;
  private readonly unit: HTMLElement;
  private readonly stack: HudStack;
  private pips: SVGSVGElement[];
  private shownScore: number; // -1 before the first view
  private shownArrows: number; // -1 before the first view

  public constructor(stack: HudStack) {
    this.element = elementFromTemplate(template, 'WindScore');
    this.points = this.part('.wind-score-points');
    this.bar = this.part('.wind-score-bar');
    this.fill = this.part('.wind-score-fill');
    this.pass = this.part('.wind-score-pass');
    this.pipRow = this.part('.wind-score-pips');
    this.left = this.part('.wind-score-left');
    this.count = this.part('.wind-score-count');
    this.unit = this.part('.wind-score-unit');
    this.pips = [];
    this.shownScore = -1;
    this.shownArrows = -1;
    this.stack = stack;
    stack.add(this.element);
  }

  public show(view: WindHudView | null): void {
    const isShown = view?.isShown ?? false;
    this.stack.setVisible(this.element, isShown);
    if (!view || !isShown) return;
    if (this.pips.length !== view.arrows) this.build(view);
    if (view.score !== this.shownScore) {
      this.shownScore = view.score;
      this.points.textContent = String(view.score);
      this.fill.style.width = `${String(Math.min(100, view.score))}%`;
      this.bar.classList.toggle('pass', view.score >= view.passScore);
    }
    if (view.arrowsLeft === this.shownArrows) return;
    this.shownArrows = view.arrowsLeft;
    for (const [index, pip] of this.pips.entries()) {
      pip.classList.toggle('used', index >= view.arrowsLeft);
    }
    this.count.textContent = String(view.arrowsLeft);
    this.unit.textContent =
      view.arrowsLeft === 1 ? 'arrow left' : 'arrows left';
    this.left.classList.toggle('low', view.arrowsLeft <= SHRINE_HUD.lowArrows);
  }

  public destroy(): void {
    this.element.remove();
  }

  private build(view: WindHudView): void {
    this.element.style.setProperty('--pass', `${String(view.passScore)}%`);
    this.pass.textContent = `Pass ${String(view.passScore)}`;
    this.pips = Array.from({ length: view.arrows }, () => WindScore.pip());
    this.pipRow.replaceChildren(...this.pips);
    this.shownArrows = -1;
  }

  private part(selector: string): HTMLElement {
    const found = this.element.querySelector<HTMLElement>(selector);
    if (!found) throw new Error(`WindScore template has no ${selector}`);
    return found;
  }

  private static pip(): SVGSVGElement {
    const svg = document.createElementNS(WindScore.SVG, 'svg');
    const use = document.createElementNS(WindScore.SVG, 'use');
    use.setAttribute('href', `${NOTICES.iconSheet}#arrow-pip`);
    svg.setAttribute('aria-hidden', 'true');
    svg.append(use);
    return svg;
  }
}
