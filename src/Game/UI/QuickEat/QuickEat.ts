import '../ArrowSwitch/arrowSwitch.scss';
import './quickEat.scss';
import { NOTICES } from '../../../Config/hud';
import { KEY_BINDINGS } from '../../../Config/input';
import type { QuickFood } from '../../../Types/inventory';
import type {
  QuickEatEvents,
  QuickEatView,
  QuickFoodLook,
} from '../../../Types/quickEat';
import EventEmitter from '../../Core/EventEmitter';
import { keyLabel } from '../../Utils/keyLabel';
import {
  clonePart,
  elementFromTemplate,
  templatePart,
} from '../../Utils/template';
import type HudStack from '../Hud/HudStack';
import template from './quickEat.html?raw';

export default class QuickEat {
  private static readonly HOLD = 250; // ms a press must last to open the picker instead of eating
  private static readonly LINGER = 500; // ms the picker stays after the key is released
  private static readonly PEEK = 1400; // ms the picker shows after the swap button is clicked
  private static readonly SLOT_PITCH = 13.6; // units, picker slot width plus gap
  private static readonly STEP_KEYS: Readonly<Record<string, number>> = {
    KeyA: -1,
    ArrowLeft: -1,
    KeyD: 1,
    ArrowRight: 1,
  };

  private readonly root: HTMLElement;
  private readonly wrap: HTMLElement;
  private readonly swap: HTMLButtonElement;
  private readonly slot: HTMLButtonElement;
  private readonly icon: HTMLImageElement;
  private readonly count: HTMLElement;
  private readonly picker: HTMLElement;
  private readonly name: HTMLElement;
  private readonly pips: HTMLElement;
  private readonly track: HTMLElement;
  private readonly sub: HTMLElement;
  private readonly stack: HudStack;
  private readonly look: (food: QuickFood) => QuickFoodLook;
  private readonly label: string; // key cap text
  private foods: readonly QuickFood[];
  private current: QuickFood | null;
  private shown: string; // key and count on the slot face, to skip redraws
  private cursor: number;
  private isHeld: boolean;
  private isPicking: boolean;
  private isPeeking: boolean; // picker shown with the key up: each step pins at once
  private holdTimer: number;
  private hideTimer: number;

  public readonly events: EventEmitter<QuickEatEvents>;
  public isAvailable: boolean; // the key is ignored while a menu or map has the game

  public constructor(
    stack: HudStack,
    look: (food: QuickFood) => QuickFoodLook,
  ) {
    this.root = elementFromTemplate(template, 'QuickEat');
    this.wrap = this.part('.quick-eat-wrap');
    this.swap = templatePart(
      this.root,
      '.quick-eat-swap',
      HTMLButtonElement,
      'QuickEat',
    );
    this.slot = templatePart(
      this.root,
      '.quick-eat',
      HTMLButtonElement,
      'QuickEat',
    );
    this.icon = templatePart(
      this.root,
      '.quick-eat-icon',
      HTMLImageElement,
      'QuickEat',
    );
    this.count = this.part('.quick-eat-count');
    this.picker = this.part('.quick-eat-picker');
    this.name = this.part('.arrow-switch-name');
    this.pips = this.part('.arrow-switch-pips');
    this.track = this.part('.arrow-switch-track');
    this.sub = this.part('.arrow-switch-sub');
    this.stack = stack;
    this.look = look;
    this.label = keyLabel(KEY_BINDINGS.quickEat[0]);
    this.foods = [];
    this.current = null;
    this.shown = '';
    this.cursor = 0;
    this.isHeld = false;
    this.isPicking = false;
    this.isPeeking = false;
    this.holdTimer = 0;
    this.hideTimer = 0;
    this.events = new EventEmitter();
    this.isAvailable = false;
    this.setKeys();
    this.setListeners();
    stack.add(this.wrap);
    document.body.appendChild(this.picker);
  }

  public update(view: QuickEatView): void {
    this.stack.setVisible(this.wrap, view.isShown);
    this.swap.hidden = view.foods.length < 2;
    this.foods = view.foods;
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
    if (this.isPicking || this.isPeeking) this.drawPicker();
  }

  public destroy(): void {
    window.clearTimeout(this.holdTimer);
    window.clearTimeout(this.hideTimer);
    window.removeEventListener('keydown', this.onKeyDown, { capture: true });
    window.removeEventListener('keyup', this.onKeyUp, { capture: true });
    window.removeEventListener('wheel', this.onWheel, { capture: true });
    window.removeEventListener('blur', this.onBlur);
    this.slot.removeEventListener('click', this.onClick);
    this.swap.removeEventListener('click', this.onSwap);
    this.wrap.remove();
    this.picker.remove();
    this.events.destroy();
  }

  private static isQuickKey(code: string): boolean {
    return (KEY_BINDINGS.quickEat as readonly string[]).includes(code);
  }

  private part(selector: string): HTMLElement {
    return templatePart(this.root, selector, HTMLElement, 'QuickEat');
  }

  private setKeys(): void {
    this.part('.tool-slot-key').textContent = this.label;
    this.part('.quick-eat-release').textContent = this.label;
    templatePart(this.swap, 'use', SVGUseElement, 'QuickEat').setAttribute(
      'href',
      `${NOTICES.iconSheet}#swap`,
    );
  }

  private setListeners(): void {
    this.slot.addEventListener('click', this.onClick);
    this.swap.addEventListener('click', this.onSwap);
    window.addEventListener('keydown', this.onKeyDown, { capture: true });
    window.addEventListener('keyup', this.onKeyUp, { capture: true });
    window.addEventListener('wheel', this.onWheel, {
      capture: true,
      passive: false,
    });
    window.addEventListener('blur', this.onBlur);
  }

  private readonly onClick = (): void => {
    this.slot.blur();
    if (this.isAvailable && this.current)
      this.events.emit('eat', this.current.key);
  };

  private readonly onSwap = (): void => {
    this.swap.blur();
    if (!this.isAvailable || this.isHeld || this.foods.length < 2) return;
    this.cursor = this.currentIndex();
    this.picker.classList.add('open');
    this.events.emit('opened');
    this.peek();
    this.move(1);
  };

  private readonly onKeyDown = (event: KeyboardEvent): void => {
    if (QuickEat.isQuickKey(event.code)) {
      if (!this.isAvailable) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      if (event.repeat || this.isHeld) return;
      this.isHeld = true;
      this.holdTimer = window.setTimeout(this.openPicker, QuickEat.HOLD);
      return;
    }
    const step = QuickEat.STEP_KEYS[event.code];
    if (!this.isSteering || step === undefined) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    this.move(step);
  };

  private readonly onKeyUp = (event: KeyboardEvent): void => {
    if (QuickEat.isQuickKey(event.code) && this.isHeld) {
      event.preventDefault();
      event.stopImmediatePropagation();
      this.release(true);
    }
  };

  private readonly onWheel = (event: WheelEvent): void => {
    if (!this.isSteering) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (event.deltaY) this.move(Math.sign(event.deltaY));
  };

  private readonly onBlur = (): void => {
    this.release(false);
  };

  private readonly openPicker = (): void => {
    if (!this.isHeld || this.foods.length === 0) return;
    this.isPicking = true;
    this.cursor = this.currentIndex();
    this.isPeeking = false;
    window.clearTimeout(this.hideTimer);
    this.picker.classList.add('open');
    this.drawPicker();
    this.events.emit('opened');
  };

  private release(act: boolean): void {
    if (!this.isHeld) return;
    this.isHeld = false;
    window.clearTimeout(this.holdTimer);
    if (!this.isPicking) {
      if (act && this.current) this.events.emit('eat', this.current.key);
      return;
    }
    this.isPicking = false;
    const pick = this.foods[this.cursor];
    if (act && pick && pick.key !== this.current?.key)
      this.events.emit('picked', pick.key);
    if (act) this.peek(QuickEat.LINGER);
    else this.closePicker();
  }

  private get isSteering(): boolean {
    return (this.isPicking && this.isHeld) || this.isPeeking;
  }

  private peek(time: number = QuickEat.PEEK): void {
    this.isPeeking = true;
    window.clearTimeout(this.hideTimer);
    this.hideTimer = window.setTimeout(this.closePicker, time);
  }

  private readonly closePicker = (): void => {
    this.isPeeking = false;
    window.clearTimeout(this.hideTimer);
    this.picker.classList.remove('open');
  };

  private move(step: number): void {
    const count = this.foods.length;
    if (count === 0) return;
    this.cursor = (this.cursor + step + count) % count;
    this.drawPicker();
    if (!this.isPeeking) return;
    const pick = this.foods[this.cursor];
    if (pick && pick.key !== this.current?.key)
      this.events.emit('picked', pick.key);
    this.peek();
  }

  private currentIndex(): number {
    const key = this.current?.key;
    return Math.max(
      0,
      this.foods.findIndex((food) => food.key === key),
    );
  }

  private drawFace(): void {
    const food = this.current;
    if (!food) {
      this.icon.removeAttribute('src');
      this.count.textContent = '';
      this.slot.setAttribute('aria-label', 'Quick eat: no food');
      return;
    }
    const look = this.look(food);
    this.icon.src = look.icon;
    this.count.textContent = `×${String(food.count)}`;
    this.slot.setAttribute('aria-label', `Quick eat: ${look.name}`);
    this.slot.title = `${look.name} · tap ${this.label} to eat`;
  }

  private drawPicker(): void {
    this.cursor = Math.min(this.cursor, Math.max(0, this.foods.length - 1));
    const key = this.current?.key;
    this.track.replaceChildren(
      ...this.foods.map((food) => this.pickerSlot(food, food.key === key)),
    );
    this.track.style.setProperty(
      '--offset',
      String(-6 - this.cursor * QuickEat.SLOT_PITCH),
    );
    const food = this.foods[this.cursor];
    const look = food ? this.look(food) : null;
    this.name.textContent = look?.name ?? '';
    this.sub.textContent = look?.note ?? '';
    this.pips.replaceChildren(
      ...[...this.foods.keys()].map((index) => {
        const pip = clonePart(this.root, 'pip', 'QuickEat');
        pip.classList.toggle('on', index === this.cursor);
        return pip;
      }),
    );
  }

  private pickerSlot(food: QuickFood, isCurrent: boolean): HTMLElement {
    const slot = clonePart(this.root, 'slot', 'QuickEat');
    slot.classList.toggle('equipped', isCurrent);
    templatePart(slot, '.arrow-switch-icon', HTMLImageElement, 'QuickEat').src =
      this.look(food).icon;
    templatePart(
      slot,
      '.arrow-switch-tag',
      HTMLElement,
      'QuickEat',
    ).textContent = String(food.count);
    return slot;
  }
}
