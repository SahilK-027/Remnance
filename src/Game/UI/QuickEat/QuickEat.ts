import './quickEat.scss';
import { KEY_BINDINGS } from '../../../Config/input';
import type { QuickFood } from '../../../Types/inventory';
import type {
  QuickEatEvents,
  QuickEatView,
  QuickFoodLook,
} from '../../../Types/quickEat';
import EventEmitter from '../../Core/EventEmitter';
import { keyLabel } from '../../Utils/keyLabel';
import { loadImage } from '../../Utils/loadImage';
import { elementFromTemplate, templatePart } from '../../Utils/template';
import type HudStack from '../Hud/HudStack';
import template from './quickEat.html?raw';

export default class QuickEat {
  private readonly wrap: HTMLElement;
  private readonly swap: HTMLButtonElement;
  private readonly slot: HTMLButtonElement;
  private readonly icon: HTMLImageElement;
  private readonly count: HTMLElement;
  private readonly stack: HudStack;
  private readonly look: (food: QuickFood) => QuickFoodLook;
  private readonly label: string;
  private current: QuickFood | null;
  private shown: string; // key and count on the slot face, to skip redraws

  public readonly events: EventEmitter<QuickEatEvents>;
  public isAvailable: boolean;

  public constructor(
    stack: HudStack,
    look: (food: QuickFood) => QuickFoodLook,
  ) {
    this.wrap = elementFromTemplate(template, 'QuickEat');
    this.swap = this.part('.quick-eat-swap', HTMLButtonElement);
    this.slot = this.part('.quick-eat', HTMLButtonElement);
    this.icon = this.part('.quick-eat-icon', HTMLImageElement);
    this.count = this.part('.quick-eat-count', HTMLElement);
    this.stack = stack;
    this.look = look;
    this.label = keyLabel(KEY_BINDINGS.quickEat[0]);
    this.current = null;
    this.shown = '';
    this.events = new EventEmitter();
    this.isAvailable = false;
    this.setKeys();
    this.setListeners();
    stack.add(this.wrap);
  }

  public update(view: QuickEatView): void {
    this.stack.setVisible(this.wrap, view.isShown);
    this.swap.hidden = view.foods.length < 2;
    this.current = view.current;
    this.slot.classList.toggle('empty', !view.current);
    this.slot.classList.toggle('low', view.isLow && view.progress === 0);
    this.slot.classList.toggle('eating', view.progress > 0);
    this.slot.style.setProperty('--progress', view.progress.toFixed(3));
    const shown = view.current
      ? `${view.current.key}:${String(view.current.count)}`
      : '';
    if (shown === this.shown) return;
    this.shown = shown;
    this.drawFace();
  }

  public refreshIcon(): void {
    if (this.current) this.drawFace();
  }

  public destroy(): void {
    window.removeEventListener('keydown', this.onKeyDown, { capture: true });
    this.slot.removeEventListener('click', this.onClick);
    this.swap.removeEventListener('click', this.onSwap);
    this.wrap.remove();
    this.events.destroy();
  }

  private part<T extends HTMLElement>(
    selector: string,
    type: abstract new () => T,
  ): T {
    return templatePart(this.wrap, selector, type, 'QuickEat');
  }

  private setKeys(): void {
    this.part('.tool-slot-key', HTMLElement).textContent = this.label;
    this.swap.textContent = keyLabel(KEY_BINDINGS.switchFood[0]);
  }

  private setListeners(): void {
    this.slot.addEventListener('click', this.onClick);
    this.swap.addEventListener('click', this.onSwap);
    window.addEventListener('keydown', this.onKeyDown, { capture: true });
  }

  private eat(): void {
    if (!this.isAvailable) return;
    if (this.current) this.events.emit('eat', this.current.key);
    else this.events.emit('empty');
  }

  private readonly onClick = (): void => {
    this.slot.blur();
    this.eat();
  };

  private readonly onSwap = (): void => {
    this.swap.blur();
    this.events.emit('switched');
  };

  private readonly onKeyDown = (event: KeyboardEvent): void => {
    if (event.target instanceof HTMLInputElement) return;
    if (event.code !== KEY_BINDINGS.quickEat[0] || !this.isAvailable) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (!event.repeat) this.eat();
  };

  private drawFace(): void {
    const food = this.current;
    if (!food) {
      this.icon.removeAttribute('src');
      this.slot.classList.remove('waiting');
      this.count.textContent = '';
      this.slot.setAttribute('aria-label', 'Eat: no food');
      return;
    }
    const look = this.look(food);
    loadImage(this.icon, look.icon, (isWaiting) => {
      this.slot.classList.toggle('waiting', isWaiting);
    });
    this.count.textContent = `×${String(food.count)}`;
    this.slot.setAttribute('aria-label', `Eat ${look.name}`);
    this.slot.title = `${look.name} · press ${this.label} to eat`;
  }
}
