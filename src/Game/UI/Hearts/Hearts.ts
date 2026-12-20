import './hearts.scss';
import { GOLD_HEART_TIP } from '../../../Config/hud';
import { PLAYER } from '../../../Config/player';
import { elementFromTemplate } from '../../Utils/template';
import type HudStack from '../Hud/HudStack';
import template from './hearts.html?raw';

export default class Hearts {
  private readonly element: HTMLElement;
  private readonly red: SVGSVGElement[];
  private readonly gold: SVGSVGElement;
  private readonly tip: HTMLElement; // hover target round the golden heart, its text in data-tip
  private shownValue: number; // hearts, -1 before the first draw
  private shownGold: number; // hearts, -1 before the first draw

  public constructor(stack: HudStack) {
    this.element = elementFromTemplate(template, 'Hearts');
    const prototype = this.element.querySelector('.heart');
    const tip = this.element.querySelector<HTMLElement>('.hearts-tip');
    if (!(prototype instanceof SVGSVGElement) || !tip) {
      throw new Error('Hearts template is missing parts');
    }
    this.tip = tip;
    prototype.remove();
    this.red = [];
    for (let i = 0; i < PLAYER.health.max; i++) {
      this.red.push(Hearts.copy(prototype));
    }
    this.gold = Hearts.copy(prototype);
    this.gold.classList.add('gold');
    this.tip.append(this.gold);
    this.element.append(...this.red, this.tip);
    this.shownValue = -1;
    this.shownGold = -1;
    stack.add(this.element);
    stack.setVisible(this.element, true);
  }

  public guard(): void {
    Hearts.replay(this.element, 'guarded');
  }

  public update(value: number, gold: number, isMending: boolean): void {
    this.element.classList.toggle('mending', isMending);
    if (value === this.shownValue && gold === this.shownGold) return;
    const isFirst = this.shownValue < 0;
    const lost = value + gold < this.shownValue + this.shownGold;
    const gained = value > this.shownValue;
    const goldBefore = this.shownGold;
    this.shownValue = value;
    this.shownGold = gold;
    for (const [index, heart] of this.red.entries()) {
      Hearts.fill(heart, value - index);
      heart.classList.toggle('next', index === Math.floor(value));
    }
    const { goldMax } = PLAYER.health;
    Hearts.fill(this.gold, gold / goldMax);
    this.gold.classList.toggle('empty', gold <= 0);
    this.tip.dataset.tip =
      gold > 0 ? GOLD_HEART_TIP.full : GOLD_HEART_TIP.empty;
    this.element.classList.toggle('low', value <= 1);
    if (isFirst) return;
    if (gold < goldBefore) this.cutGold(gold / goldMax, goldBefore / goldMax);
    if (lost) Hearts.replay(this.element, 'hit');
    else if (gained) Hearts.replay(this.element, 'heal');
  }

  public destroy(): void {
    this.element.remove();
  }

  private cutGold(from: number, to: number): void {
    this.gold.style.setProperty('--cut-from', String(from));
    this.gold.style.setProperty('--cut-to', String(to));
    Hearts.replay(this.gold, 'cut');
  }

  private static replay(element: Element, name: string): void {
    element.classList.remove(name);
    requestAnimationFrame(() => {
      element.classList.add(name);
    });
  }

  private static copy(prototype: SVGSVGElement): SVGSVGElement {
    const heart = prototype.cloneNode(true);
    if (!(heart instanceof SVGSVGElement)) {
      throw new Error('Hearts could not copy a heart');
    }
    return heart;
  }

  private static fill(heart: SVGSVGElement, fill: number): void {
    heart.style.setProperty('--fill', String(Math.min(1, Math.max(0, fill))));
  }
}
