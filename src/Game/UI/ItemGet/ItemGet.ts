import './itemGet.scss';
import type { RewardCard } from '../../../Types/chests';
import EventEmitter from '../../Core/EventEmitter';
import { elementFromTemplate } from '../../Utils/template';
import template from './itemGet.html?raw';

interface ItemGetEvents {
  closed: undefined;
}

export default class ItemGet {
  private static readonly HOLD = 3.6; // s the card stays without input
  private static readonly MIN_TIME = 0.8; // s before interact may close it
  private static readonly FADE = 0.35; // s the card takes to fade out

  private readonly element: HTMLElement;
  private readonly art: HTMLImageElement;
  private readonly kicker: HTMLElement;
  private readonly name: HTMLElement;
  private readonly stat: HTMLElement;
  private readonly about: HTMLElement;
  private time: number; // s since shown, -1 while hidden
  private fadeTime: number; // s since closing began, -1 while open
  private readonly waiting: RewardCard[]; // cards earned while another shows, one at a time

  public readonly events: EventEmitter<ItemGetEvents>;

  public constructor() {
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
    this.time = -1;
    this.fadeTime = -1;
    this.waiting = [];
    this.events = new EventEmitter();
    document.body.appendChild(this.element);
  }

  public get isOpen(): boolean {
    return this.time >= 0;
  }

  public show(card: RewardCard): void {
    if (this.time >= 0) {
      this.waiting.push(card);
      return;
    }
    this.art.src = card.art;
    this.kicker.textContent = card.kicker;
    this.name.textContent = card.name;
    this.stat.textContent = card.stat ?? '';
    this.about.textContent = card.text;
    this.time = 0;
    this.fadeTime = -1;
    this.element.classList.remove('visible', 'closing');
    requestAnimationFrame(() => {
      this.element.classList.add('visible');
    });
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
    if (this.fadeTime < ItemGet.FADE) return;
    this.time = -1;
    this.fadeTime = -1;
    this.element.classList.remove('visible', 'closing');
    this.events.emit('closed');
    const next = this.waiting.shift();
    if (next) this.show(next);
  }

  public destroy(): void {
    this.events.destroy();
    this.element.remove();
  }

  private beginClose(): void {
    this.fadeTime = 0;
    this.element.classList.add('closing');
  }

  private part(selector: string): HTMLElement {
    const found = this.element.querySelector<HTMLElement>(selector);
    if (!found) throw new Error(`ItemGet template has no ${selector}`);
    return found;
  }
}
