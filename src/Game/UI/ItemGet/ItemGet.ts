import './itemGet.scss';
import { HUD_MOTION } from '../../../Config/hud';
import type { RewardCard } from '../../../Types/chests';
import EventEmitter from '../../Core/EventEmitter';
import { linkIcons } from '../../Utils/icons';
import { elementFromTemplate } from '../../Utils/template';
import type HudStack from '../Hud/HudStack';
import template from './itemGet.html?raw';

interface ItemGetEvents {
  opened: undefined;
  closed: undefined;
}

export default class ItemGet {
  private static readonly HOLD = 3.6;
  private static readonly MIN_TIME = 0.8;

  private readonly element: HTMLElement;
  private readonly art: HTMLImageElement;
  private readonly kicker: HTMLElement;
  private readonly name: HTMLElement;
  private readonly stat: HTMLElement;
  private readonly about: HTMLElement;
  private readonly close: HTMLElement;
  private readonly stack: HudStack;
  private time: number; // time since shown, -1 while hidden
  private fadeTime: number; // time since closing began, -1 while open

  public readonly events: EventEmitter<ItemGetEvents>;

  public constructor(stack: HudStack) {
    this.element = elementFromTemplate(template, 'ItemGet');
    const art = this.element.querySelector('.item-get-art');
    if (!(art instanceof HTMLImageElement)) {
      throw new Error('ItemGet template has no art');
    }
    this.art = art;
    this.kicker = this.part('.item-get-kicker');
    this.name = this.part('.item-get-name');
    this.stat = this.part('.item-get-stat');
    this.about = this.part('.item-get-about');
    this.close = this.part('.item-get-close');
    this.time = -1;
    this.fadeTime = -1;
    this.events = new EventEmitter();
    this.stack = stack;
    linkIcons(this.element);
    this.close.addEventListener('click', this.onClose);
    stack.add(this.element);
  }

  public get isOpen(): boolean {
    return this.time >= 0;
  }

  public show(card: RewardCard): void {
    this.art.src = card.art;
    this.kicker.textContent = card.kicker;
    this.name.textContent = card.name;
    this.stat.textContent = card.stat ?? '';
    this.about.textContent = card.text;
    this.time = 0;
    this.fadeTime = -1;
    this.stack.setVisible(this.element, true);
    this.events.emit('opened');
  }

  public tryClose(): boolean {
    if (this.time < ItemGet.MIN_TIME || this.fadeTime >= 0) return false;
    this.beginClose();
    return true;
  }

  public update(delta: number): void {
    if (this.time < 0) return;
    this.time += delta;
    this.element.style.setProperty(
      '--left',
      String(Math.max(0, 1 - this.time / ItemGet.HOLD)),
    );
    if (this.fadeTime < 0) {
      if (this.time >= ItemGet.HOLD) this.beginClose();
      return;
    }
    this.fadeTime += delta;
    if (this.fadeTime < HUD_MOTION.exit) return;
    this.time = -1;
    this.fadeTime = -1;
    this.events.emit('closed');
  }

  public destroy(): void {
    this.close.removeEventListener('click', this.onClose);
    this.events.destroy();
    this.element.remove();
  }

  private readonly onClose = (): void => {
    this.close.blur();
    this.tryClose();
  };

  private beginClose(): void {
    this.fadeTime = 0;
    this.stack.setVisible(this.element, false);
  }

  private part(selector: string): HTMLElement {
    const found = this.element.querySelector<HTMLElement>(selector);
    if (!found) throw new Error(`ItemGet template has no ${selector}`);
    return found;
  }
}
