import './switcher.scss';
import { KEY_BINDINGS } from '../../../Config/input';
import type {
  SwitcherEvents,
  SwitcherId,
  SwitcherItem,
  SwitcherList,
  SwitcherPick,
} from '../../../Types/switcher';
import EventEmitter from '../../Core/EventEmitter';
import { keyLabel } from '../../Utils/keyLabel';
import { loadImage } from '../../Utils/loadImage';
import {
  clonePart,
  elementFromTemplate,
  templatePart,
} from '../../Utils/template';
import template from './switcher.html?raw';

export default class Switcher {
  private static readonly LINGER = 400; // ms after the last tap
  private static readonly EQUIP_TIME = 200; // ms the equipped flash shows before closing
  private static readonly SLOT_WIDTH = 11; // units, matches $slot in switcher.scss
  private static readonly SLOT_PITCH = 13.6; // units, matches $slot plus $gap in switcher.scss
  private static readonly KEYS: Readonly<Record<SwitcherId, string>> = {
    arrows: KEY_BINDINGS.switchArrow[0],
    weapons: KEY_BINDINGS.switchWeapon[0],
    food: KEY_BINDINGS.switchFood[0],
  };

  private readonly element: HTMLElement;
  private readonly name: HTMLElement;
  private readonly pips: HTMLElement;
  private readonly track: HTMLElement;
  private readonly corners: HTMLElement;
  private readonly note: HTMLElement;
  private readonly keyCap: HTMLElement;
  private readonly listOf: (id: SwitcherId) => SwitcherList;
  private openId: SwitcherId | null;
  private list: SwitcherList;
  private cursor: number;
  private heldCode: string | null;
  private hasScrolled: boolean;
  private isEquipping: boolean;
  private confirmTimer: number;

  public readonly events: EventEmitter<SwitcherEvents>;
  public isAvailable: boolean;

  public constructor(listOf: (id: SwitcherId) => SwitcherList) {
    this.element = elementFromTemplate(template, 'Switcher');
    this.name = this.part('.switcher-name');
    this.pips = this.part('.switcher-pips');
    this.track = this.part('.switcher-track');
    this.corners = this.part('.switcher-cursor');
    this.note = this.part('.switcher-note');
    this.keyCap = this.part('.switcher-key');
    this.listOf = listOf;
    this.openId = null;
    this.list = { items: [], current: null };
    this.cursor = 0;
    this.heldCode = null;
    this.hasScrolled = false;
    this.isEquipping = false;
    this.confirmTimer = 0;
    this.events = new EventEmitter();
    this.isAvailable = false;
    this.setListeners();
    document.body.appendChild(this.element);
  }

  public next(id: SwitcherId): void {
    if (!this.openId && !this.isAvailable) return;
    if (this.openId !== id || this.isEquipping) {
      this.finish();
      if (!this.open(id)) return;
    }
    this.move(1);
    this.scheduleConfirm();
  }

  public refreshIcons(): void {
    if (!this.openId) return;
    const { items } = this.listOf(this.openId);
    [...this.track.children].forEach((slot, index) => {
      const item = items[index];
      if (item) Switcher.setIcon(slot, item.icon);
    });
  }

  public destroy(): void {
    window.clearTimeout(this.confirmTimer);
    window.removeEventListener('keydown', this.onKeyDown, { capture: true });
    window.removeEventListener('keyup', this.onKeyUp, { capture: true });
    window.removeEventListener('wheel', this.onWheel, { capture: true });
    window.removeEventListener('blur', this.onBlur);
    this.element.removeEventListener('click', this.onClick);
    this.element.remove();
    this.events.destroy();
  }

  private static idOf(code: string): SwitcherId | undefined {
    const ids = Object.keys(Switcher.KEYS) as SwitcherId[];
    return ids.find((id) => Switcher.KEYS[id] === code);
  }

  private static setIcon(slot: Element, icon: string): void {
    loadImage(
      templatePart(slot, '.switcher-icon', HTMLImageElement, 'Switcher'),
      icon,
      (isWaiting) => {
        slot.classList.toggle('waiting', isWaiting);
      },
    );
  }

  private static consume(event: Event): void {
    event.preventDefault();
    event.stopImmediatePropagation();
  }

  private part(selector: string): HTMLElement {
    return templatePart(this.element, selector, HTMLElement, 'Switcher');
  }

  private setListeners(): void {
    window.addEventListener('keydown', this.onKeyDown, { capture: true });
    window.addEventListener('keyup', this.onKeyUp, { capture: true });
    window.addEventListener('wheel', this.onWheel, {
      capture: true,
      passive: false,
    });
    window.addEventListener('blur', this.onBlur);
    this.element.addEventListener('click', this.onClick);
  }

  private readonly onKeyDown = (event: KeyboardEvent): void => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.target instanceof HTMLInputElement) return;
    if (this.openId && event.code === 'Escape') {
      Switcher.consume(event);
      this.dismiss();
      return;
    }
    const id = Switcher.idOf(event.code);
    if (!id || (!this.openId && !this.isAvailable)) return;
    Switcher.consume(event);
    if (event.repeat) return;
    this.heldCode = event.code;
    this.next(id);
  };

  private readonly onKeyUp = (event: KeyboardEvent): void => {
    if (event.code !== this.heldCode && event.key !== 'Meta') return;
    this.heldCode = null;
    if (!this.openId) return;
    if (this.hasScrolled) this.confirm();
    else this.scheduleConfirm();
  };

  private readonly onWheel = (event: WheelEvent): void => {
    if (!this.openId) return;
    Switcher.consume(event);
    if (!event.deltaY || this.isEquipping) return;
    this.hasScrolled = true;
    this.move(Math.sign(event.deltaY));
    this.scheduleConfirm();
  };

  private readonly onBlur = (): void => {
    this.heldCode = null;
    this.dismiss();
  };

  private readonly onClick = (): void => {
    this.confirm();
  };

  private open(id: SwitcherId): boolean {
    this.list = this.listOf(id);
    const { items, current } = this.list;
    if (items.length === 0) {
      this.events.emit('empty', id);
      return false;
    }
    this.openId = id;
    this.hasScrolled = false;
    this.isEquipping = false;
    this.element.classList.remove('equipping');
    this.cursor = Math.max(
      0,
      items.findIndex((item) => item.key === current),
    );
    this.keyCap.textContent = keyLabel(Switcher.KEYS[id]);
    this.track.replaceChildren(...items.map((item) => this.slot(item)));
    this.pips.replaceChildren(
      ...items.map(() => clonePart(this.element, 'pip', 'Switcher')),
    );
    this.placeTrack();
    this.element.classList.add('open');
    this.events.emit('opened');
    return true;
  }

  private placeTrack(): void {
    this.track.classList.add('placing');
    this.draw();
    this.track.getBoundingClientRect();
    this.track.classList.remove('placing');
  }

  private close(): void {
    window.clearTimeout(this.confirmTimer);
    if (!this.openId) return;
    this.openId = null;
    this.element.classList.remove('open');
    this.events.emit('closed');
  }

  private readonly confirm = (): void => {
    if (!this.openId || this.isEquipping) return;
    if (!this.choice()) {
      this.close();
      return;
    }
    window.clearTimeout(this.confirmTimer);
    this.isEquipping = true;
    this.element.classList.add('equipping');
    [...this.track.children].forEach((slot, index) => {
      slot.classList.toggle('equipped', index === this.cursor);
    });
    this.events.emit('equipped');
    this.confirmTimer = window.setTimeout(this.finish, Switcher.EQUIP_TIME);
  };

  private readonly finish = (): void => {
    const pick = this.choice();
    this.close();
    if (pick) this.events.emit('picked', pick);
  };

  private dismiss(): void {
    if (this.isEquipping) this.finish();
    else this.close();
  }

  private choice(): SwitcherPick | null {
    const { openId: id, list } = this;
    const item = list.items[this.cursor];
    if (!id || !item || item.isLocked || item.key === list.current) return null;
    return { id, key: item.key };
  }

  private scheduleConfirm(): void {
    if (this.isEquipping) return;
    window.clearTimeout(this.confirmTimer);
    if (this.heldCode === null)
      this.confirmTimer = window.setTimeout(this.confirm, Switcher.LINGER);
  }

  private move(step: number): void {
    const { items } = this.list;
    const from = this.cursor;
    do {
      this.cursor = (this.cursor + step + items.length) % items.length;
    } while (items[this.cursor]?.isLocked && this.cursor !== from);
    if (this.cursor === from) return;
    this.draw();
    this.events.emit('moved');
  }

  private draw(): void {
    for (const pulse of this.corners.getAnimations()) pulse.currentTime = 0;
    const item = this.list.items[this.cursor];
    this.name.textContent = item?.name ?? '';
    this.note.textContent = item?.note ?? '';
    this.track.style.setProperty(
      '--offset',
      String(-Switcher.SLOT_WIDTH / 2 - this.cursor * Switcher.SLOT_PITCH),
    );
    [...this.pips.children].forEach((pip, index) => {
      pip.classList.toggle('on', index === this.cursor);
    });
  }

  private slot(item: SwitcherItem): HTMLElement {
    const slot = clonePart(this.element, 'slot', 'Switcher');
    slot.classList.toggle('locked', item.isLocked);
    slot.classList.toggle('equipped', item.key === this.list.current);
    Switcher.setIcon(slot, item.icon);
    templatePart(slot, '.switcher-tag', HTMLElement, 'Switcher').textContent =
      item.tag;
    return slot;
  }
}
