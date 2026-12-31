import './mazeTimer.scss';
import { SHRINE_COACH } from '../../../Config/shrineHud';
import type { MazeMapView } from '../../../Types/shrineHud';
import { elementFromTemplate, templatePart } from '../../Utils/template';
import type Hud from '../Hud/Hud';
import template from './mazeTimer.html?raw';

export default class MazeTimer {
  private static readonly BEAT = [
    { transform: 'scale(1.16)' },
    { transform: 'scale(1)' },
  ];
  private static readonly BEAT_TIMING = {
    duration: 320, // ms
    easing: 'cubic-bezier(0.2, 0.9, 0.3, 1)',
  };

  private readonly element: HTMLElement;
  private readonly count: HTMLElement;
  private readonly fill: HTMLElement;
  private shownSeconds: number; // 0 while closed

  public constructor(hud: Hud) {
    this.element = elementFromTemplate(template, 'MazeTimer');
    this.count = this.part('.maze-timer-count');
    this.fill = this.part('.maze-timer-fill');
    this.part('.maze-timer-label').textContent = SHRINE_COACH.maze.closes;
    this.shownSeconds = 0;
    hud.attach(this.element);
  }

  public show(view: MazeMapView | null): void {
    const isShown = view?.isOpen ?? false;
    this.element.classList.toggle('is-on', isShown);
    if (!view?.isOpen) {
      this.shownSeconds = 0;
      return;
    }
    const share = Math.max(0, view.left / view.whole);
    this.fill.style.transform = `scaleX(${share.toFixed(3)})`;
    const seconds = Math.max(1, Math.ceil(view.left));
    if (seconds === this.shownSeconds) return;
    this.shownSeconds = seconds;
    this.count.textContent = String(seconds);
    this.element.classList.toggle(
      'is-last',
      seconds <= SHRINE_COACH.maze.lastSeconds,
    );
    this.count.animate(MazeTimer.BEAT, MazeTimer.BEAT_TIMING);
  }

  public destroy(): void {
    this.element.remove();
  }

  private part(selector: string): HTMLElement {
    return templatePart(this.element, selector, HTMLElement, 'MazeTimer');
  }
}
