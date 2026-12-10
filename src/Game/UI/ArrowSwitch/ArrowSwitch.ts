import './arrowSwitch.scss';
import { ARCHERY } from '../../../Config/archery';
import { KEY_BINDINGS } from '../../../Config/input';
import { INVENTORY_ARROWS } from '../../../Config/inventoryMenu';
import type { ArrowKind } from '../../../Types/archery';
import type {
  ArrowSwitchEvents,
  ArrowSwitchState,
} from '../../../Types/arrowSwitch';
import EventEmitter from '../../Core/EventEmitter';
import {
  clonePart,
  elementFromTemplate,
  templatePart,
} from '../../Utils/template';
import template from './arrowSwitch.html?raw';

export default class ArrowSwitch {
  private static readonly LINGER = 500; // ms the rail stays after V is released
  private static readonly SLOT_PITCH = 13.6; // units, slot width plus gap
  private static readonly STEP_KEYS: Readonly<Record<string, number>> = {
    KeyA: -1,
    ArrowLeft: -1,
    KeyD: 1,
    ArrowRight: 1,
  };

  private readonly element: HTMLElement;
  private readonly name: HTMLElement;
  private readonly pips: HTMLElement;
  private readonly track: HTMLElement;
  private readonly sub: HTMLElement;
  private state: ArrowSwitchState;
  private cursor: number;
  private isHeld: boolean;
  private hasMoved: boolean;
  private hideTimer: number;

  public readonly events: EventEmitter<ArrowSwitchEvents>;
  public isAvailable: boolean; // V is ignored while a menu or map has the game

  public constructor(state: ArrowSwitchState) {
    this.element = elementFromTemplate(template, 'ArrowSwitch');
    this.name = this.part('.arrow-switch-name');
    this.pips = this.part('.arrow-switch-pips');
    this.track = this.part('.arrow-switch-track');
    this.sub = this.part('.arrow-switch-sub');
    this.state = state;
    this.cursor = this.equippedIndex();
    this.isHeld = false;
    this.hasMoved = false;
    this.hideTimer = 0;
    this.events = new EventEmitter();
    this.isAvailable = false;
    document.body.appendChild(this.element);
    window.addEventListener('keydown', this.onKeyDown, { capture: true });
    window.addEventListener('keyup', this.onKeyUp, { capture: true });
    window.addEventListener('wheel', this.onWheel, {
      capture: true,
      passive: false,
    });
    window.addEventListener('blur', this.onBlur);
    this.draw();
  }

  public update(state: ArrowSwitchState): void {
    const changed =
      state.equipped !== this.state.equipped ||
      state.unlocked.size !== this.state.unlocked.size;
    this.state = state;
    if (!changed) return;
    if (!this.isHeld) this.cursor = this.equippedIndex();
    this.draw();
  }

  public destroy(): void {
    window.clearTimeout(this.hideTimer);
    window.removeEventListener('keydown', this.onKeyDown, { capture: true });
    window.removeEventListener('keyup', this.onKeyUp, { capture: true });
    window.removeEventListener('wheel', this.onWheel, { capture: true });
    window.removeEventListener('blur', this.onBlur);
    this.element.remove();
  }

  private static isSwitchKey(code: string): boolean {
    return (KEY_BINDINGS.switchArrow as readonly string[]).includes(code);
  }

  private part(selector: string): HTMLElement {
    return templatePart(this.element, selector, HTMLElement, 'ArrowSwitch');
  }

  private equippedIndex(): number {
    return Math.max(0, ARCHERY.kinds.indexOf(this.state.equipped));
  }

  private isUnlocked(index: number): boolean {
    const kind = ARCHERY.kinds[index];
    return kind !== undefined && this.state.unlocked.has(kind);
  }

  private readonly onKeyDown = (event: KeyboardEvent): void => {
    if (ArrowSwitch.isSwitchKey(event.code)) {
      if (!this.isAvailable) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      if (event.repeat || this.isHeld) return;
      this.isHeld = true;
      this.hasMoved = false;
      this.cursor = this.equippedIndex();
      this.open();
      return;
    }
    const step = ArrowSwitch.STEP_KEYS[event.code];
    if (!this.isHeld || step === undefined) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    this.move(step);
  };

  private readonly onKeyUp = (event: KeyboardEvent): void => {
    if (ArrowSwitch.isSwitchKey(event.code) && this.isHeld) {
      event.preventDefault();
      event.stopImmediatePropagation();
      this.release(true);
      return;
    }
    if (this.isHeld && ArrowSwitch.STEP_KEYS[event.code] !== undefined) {
      event.stopImmediatePropagation();
    }
  };

  private readonly onWheel = (event: WheelEvent): void => {
    if (!this.isHeld) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (event.deltaY) this.move(Math.sign(event.deltaY));
  };

  private readonly onBlur = (): void => {
    this.release(false);
  };

  private move(step: number): void {
    const count = ARCHERY.kinds.length;
    this.cursor = (this.cursor + step + count) % count;
    this.hasMoved = true;
    this.draw();
  }

  private open(): void {
    window.clearTimeout(this.hideTimer);
    this.element.classList.add('open');
    this.draw();
  }

  private release(equip: boolean): void {
    if (!this.isHeld) return;
    this.isHeld = false;
    if (equip) {
      const pick = this.pick();
      const kind = ARCHERY.kinds[pick];
      if (kind && pick !== this.equippedIndex())
        this.events.emit('picked', kind);
    }
    window.clearTimeout(this.hideTimer);
    this.hideTimer = window.setTimeout(
      () => {
        this.element.classList.remove('open');
      },
      equip ? ArrowSwitch.LINGER : 0,
    );
  }

  private pick(): number {
    const count = ARCHERY.kinds.length;
    const equipped = this.equippedIndex();
    if (this.hasMoved) return this.isUnlocked(this.cursor) ? this.cursor : -1;
    for (let step = 1; step <= count; step++) {
      const index = (equipped + step) % count;
      if (this.isUnlocked(index)) return index;
    }
    return -1;
  }

  private draw(): void {
    const equipped = this.equippedIndex();
    this.track.replaceChildren(
      ...ARCHERY.kinds.map((kind, index) => this.slot(kind, index, equipped)),
    );
    this.track.style.setProperty(
      '--offset',
      String(-6 - this.cursor * ArrowSwitch.SLOT_PITCH),
    );
    const info = INVENTORY_ARROWS[this.cursor];
    const isLocked = !this.isUnlocked(this.cursor);
    this.name.textContent = info?.name ?? '';
    this.name.classList.toggle('locked', isLocked);
    this.sub.textContent = isLocked
      ? `Locked. ${info?.earn ?? ''}`
      : this.cursor === equipped
        ? 'Equipped'
        : '';
    this.pips.replaceChildren(
      ...ARCHERY.kinds.map((kind) => {
        const pip = clonePart(this.element, 'pip', 'ArrowSwitch');
        pip.classList.toggle('on', kind === ARCHERY.kinds[this.cursor]);
        return pip;
      }),
    );
  }

  private slot(kind: ArrowKind, index: number, equipped: number): HTMLElement {
    const slot = clonePart(this.element, 'slot', 'ArrowSwitch');
    const isLocked = !this.isUnlocked(index);
    slot.classList.toggle('locked', isLocked);
    slot.classList.toggle('equipped', index === equipped);
    templatePart(
      slot,
      '.arrow-switch-icon',
      HTMLImageElement,
      'ArrowSwitch',
    ).src = `/assets/icons/arrow_${kind}.svg`;
    return slot;
  }
}
