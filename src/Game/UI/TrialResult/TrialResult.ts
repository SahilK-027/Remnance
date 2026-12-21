import './trialResult.scss';
import { TRIAL_RESULT } from '../../../Config/hud';
import { KEY_BINDINGS } from '../../../Config/input';
import type {
  TrialResultEvents,
  TrialResultSlot,
  TrialResultView,
} from '../../../Types/hud';
import EventEmitter from '../../Core/EventEmitter';
import { keyLabel } from '../../Utils/keyLabel';
import { elementFromTemplate } from '../../Utils/template';
import template from './trialResult.html?raw';

export default class TrialResult {
  private readonly element: HTMLElement;
  private isWon: boolean;

  public readonly events: EventEmitter<TrialResultEvents>;

  public constructor() {
    this.element = elementFromTemplate(template, 'TrialResult');
    this.isWon = false;
    this.events = new EventEmitter();
    this.setElement();
  }

  public show(view: TrialResultView): void {
    const texts = view.isWon ? TRIAL_RESULT.won : TRIAL_RESULT.failed;
    this.isWon = view.isWon;
    this.element.classList.toggle('won', view.isWon);
    this.part('.trial-result-kicker').textContent = view.kicker;
    this.part('.trial-result-title').textContent = texts.title;
    this.part('.trial-result-reason').textContent = view.reason;
    this.part('.trial-result-count').textContent =
      `${String(view.taken)} / ${String(view.total)}`;
    this.part('.trial-result-time').textContent = `${view.time.toFixed(1)} s`;
    this.part('.trial-result-record').hidden = view.best === null;
    this.part('.trial-result-best').textContent =
      `${(view.best ?? 0).toFixed(1)} s`;
    this.part('.trial-result-primary span').textContent = texts.primary;
    this.part('.trial-result-secondary span').textContent = texts.secondary;
    this.element.hidden = false;
  }

  public hide(): void {
    this.element.hidden = true;
  }

  public choose(slot: TrialResultSlot): void {
    const isRetry = (slot === 'primary') !== this.isWon;
    this.events.emit('chosen', isRetry ? 'retry' : 'leave');
  }

  public destroy(): void {
    this.events.destroy();
    this.element.remove();
  }

  private setElement(): void {
    const slots = { primary: 'interact', secondary: 'ride' } as const;
    for (const slot of ['primary', 'secondary'] as const) {
      const button = `.trial-result-${slot}`;
      this.part(`${button} kbd`).textContent = keyLabel(
        KEY_BINDINGS[slots[slot]][0],
      );
      this.part(button).addEventListener('click', () => {
        this.choose(slot);
      });
    }
    document.body.appendChild(this.element);
  }

  private part(selector: string): HTMLElement {
    const element = this.element.querySelector<HTMLElement>(selector);
    if (!element) throw new Error(`TrialResult template has no ${selector}`);
    return element;
  }
}
