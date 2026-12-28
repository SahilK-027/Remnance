import './ending.scss';
import { ENDING } from '../../../Config/ending';
import type {
  CreditSection,
  EndingEvents,
  EndingPhase,
  EndingStats,
} from '../../../Types/ending';
import EventEmitter from '../../Core/EventEmitter';
import { badgeAt } from '../../Utils/gameProgress';
import {
  clonePart,
  elementFromTemplate,
  templatePart,
} from '../../Utils/template';
import template from './ending.html?raw';

export default class Ending {
  private static readonly NAME = 'Ending';
  private static readonly REMOVE_AFTER = 1700;
  private static readonly PREVIOUS_KEYS = ['ArrowUp', 'KeyW'];
  private static readonly NEXT_KEYS = ['ArrowDown', 'KeyS'];
  private static readonly SELECT_KEYS = ['Enter', 'NumpadEnter', 'Space'];

  private readonly element: HTMLElement;
  private readonly layers: HTMLElement[];
  private readonly cards: HTMLElement[];
  private readonly roll: HTMLElement;
  private readonly progress: HTMLElement;
  private readonly hint: HTMLElement;
  private readonly ring: HTMLElement;
  private readonly note: HTMLElement;
  private readonly items: HTMLElement[];
  private phase: EndingPhase;
  private phaseTime: number;
  private rollOffset: number; // px
  private skipHeld: number;
  private selected: number;
  private isFast: boolean;
  private isClosing: boolean;
  private lastFrame: number; // ms
  private frame: number;

  public readonly events: EventEmitter<EndingEvents>;

  public constructor(stats: EndingStats) {
    this.element = elementFromTemplate(template, Ending.NAME);
    this.layers = [
      ...this.element.querySelectorAll<HTMLElement>('[data-phase]'),
    ];
    this.cards = [
      ...this.element.querySelectorAll<HTMLElement>('.ending-card'),
    ];
    this.roll = this.part('.ending-roll');
    this.progress = this.part('.ending-progress-fill');
    this.hint = this.part('.ending-hint');
    this.ring = this.part('.ending-ring');
    this.note = this.part('.ending-note');
    this.items = [];
    this.phase = 'title';
    this.phaseTime = 0;
    this.rollOffset = 0;
    this.skipHeld = 0;
    this.selected = 0;
    this.isFast = false;
    this.isClosing = false;
    this.lastFrame = 0;
    this.frame = 0;
    this.events = new EventEmitter<EndingEvents>();
    for (const section of ENDING.roll) this.addSection(section);
    this.addItems();
    this.fillStats(stats);
  }

  public play(isCovered: boolean): void {
    this.element.classList.toggle('covered', isCovered);
    document.body.appendChild(this.element);
    window.addEventListener('keydown', this.onKeyDown, { capture: true });
    window.addEventListener('keyup', this.onKeyUp, { capture: true });
    window.addEventListener('blur', this.onBlur);
    requestAnimationFrame(() => {
      this.element.classList.add('open');
    });
    this.enter('title');
    this.lastFrame = performance.now();
    this.frame = requestAnimationFrame(this.tick);
  }

  private get rollSeconds(): number {
    return (
      ENDING.musicLength -
      ENDING.titleTime -
      ENDING.cardTime * this.cards.length -
      ENDING.thanksTime
    );
  }

  private get canSkip(): boolean {
    return this.phase === 'cards' || this.phase === 'roll';
  }

  private part(selector: string): HTMLElement {
    return templatePart(this.element, selector, HTMLElement, Ending.NAME);
  }

  private addSection(section: CreditSection): void {
    const element = clonePart(this.element, 'section', Ending.NAME);
    templatePart(
      element,
      '.ending-kicker',
      HTMLElement,
      Ending.NAME,
    ).textContent = section.kicker;
    templatePart(
      element,
      '.ending-section-title',
      HTMLElement,
      Ending.NAME,
    ).textContent = section.title;
    for (const row of section.rows) {
      const line = clonePart(this.element, 'row', Ending.NAME);
      templatePart(line, '.ending-work', HTMLElement, Ending.NAME).textContent =
        row.work;
      templatePart(
        line,
        '.ending-who-name',
        HTMLElement,
        Ending.NAME,
      ).textContent = row.who;
      templatePart(
        line,
        '.ending-licence',
        HTMLElement,
        Ending.NAME,
      ).textContent = row.licence ?? '';
      element.appendChild(line);
    }
    this.roll.appendChild(element);
  }

  private addItems(): void {
    const menu = this.part('.ending-menu');
    ENDING.items.forEach((item, index) => {
      const button = clonePart(this.element, 'item', Ending.NAME);
      templatePart(
        button,
        '.ending-item-label',
        HTMLElement,
        Ending.NAME,
      ).textContent = item.label;
      button.addEventListener('mouseenter', () => {
        this.select(index);
      });
      button.addEventListener('click', () => {
        this.choose(index);
      });
      menu.appendChild(button);
      this.items.push(button);
    });
  }

  private fillStats(stats: EndingStats): void {
    this.part('.ending-shrines').textContent = stats.shrines;
    this.part('.ending-keys').textContent = String(stats.keys);
    this.part('.ending-season').textContent = stats.season;
    this.part('.ending-day').textContent = `Day ${String(stats.day)}`;
    const { level } = stats;
    this.part('.ending-percent').textContent = `${String(level)}%`;
    this.part('.ending-level').textContent = `Level ${String(level)}`;
    this.part('.ending-badge').textContent = `${badgeAt(level).name} badge`;
    this.part('.ending-level-bar').style.setProperty(
      '--progress',
      `${String(level)}%`,
    );
  }

  private enter(phase: EndingPhase): void {
    this.phase = phase;
    this.phaseTime = 0;
    this.rollOffset = 0;
    this.skipHeld = 0;
    this.element.classList.toggle('lifted', phase === 'after');
    for (const layer of this.layers)
      layer.classList.toggle('on', layer.dataset.phase === phase);
    this.hint.classList.toggle('on', this.canSkip);
    if (phase === 'after') this.select(0);
  }

  private readonly tick = (now: number): void => {
    const delta = Math.min(ENDING.maxDelta, (now - this.lastFrame) / 1000);
    this.lastFrame = now;
    const rate = this.isFast && this.canSkip ? ENDING.fastRate : 1;
    this.phaseTime += delta * rate;
    this.updatePhase(delta * rate);
    this.updateSkip(delta);
    this.frame = requestAnimationFrame(this.tick);
  };

  private updatePhase(step: number): void {
    switch (this.phase) {
      case 'title':
        if (this.phaseTime > ENDING.titleTime) this.enter('cards');
        return;
      case 'cards': {
        const index = Math.floor(this.phaseTime / ENDING.cardTime);
        this.cards.forEach((card, cardIndex) => {
          card.classList.toggle('on', cardIndex === index);
        });
        if (index >= this.cards.length) this.enter('roll');
        return;
      }
      case 'roll': {
        const length = this.roll.offsetHeight;
        this.rollOffset += step * (length / this.rollSeconds);
        this.roll.style.transform = `translateY(${String(-this.rollOffset)}px)`;
        this.progress.style.width = `${String(Math.min(100, (this.rollOffset / length) * 100))}%`;
        if (this.rollOffset >= length) this.enter('thanks');
        return;
      }
      case 'thanks':
        if (this.phaseTime > ENDING.thanksTime) this.enter('after');
        return;
      case 'after':
        return;
    }
  }

  private updateSkip(delta: number): void {
    if (this.skipHeld > 0) this.skipHeld += delta;
    const share = Math.min(1, this.skipHeld / ENDING.skipHold);
    this.ring.style.setProperty('--held', `${String(share * 100)}%`);
    if (share >= 1) this.enter('after');
  }

  private select(index: number): void {
    this.selected = index;
    this.items.forEach((item, itemIndex) => {
      item.classList.toggle('selected', itemIndex === index);
    });
    this.note.textContent = ENDING.items[index]?.note ?? '';
  }

  private choose(index: number): void {
    const item = ENDING.items[index];
    if (!item || this.isClosing) return;
    this.close();
    this.events.emit('chosen', item.id);
  }

  private close(): void {
    this.isClosing = true;
    window.removeEventListener('keydown', this.onKeyDown, { capture: true });
    window.removeEventListener('keyup', this.onKeyUp, { capture: true });
    window.removeEventListener('blur', this.onBlur);
    this.element.classList.remove('open', 'covered');
    window.setTimeout(() => {
      cancelAnimationFrame(this.frame);
      this.element.remove();
    }, Ending.REMOVE_AFTER);
  }

  private readonly onKeyDown = (event: KeyboardEvent): void => {
    event.preventDefault();
    event.stopImmediatePropagation();
    if (this.phase === 'after') {
      if (!event.repeat) this.onMenuKey(event.code);
      return;
    }
    if (event.code === 'Space') this.isFast = true;
    if (event.code === 'Escape' && this.canSkip && this.skipHeld === 0)
      this.skipHeld = Number.EPSILON;
  };

  private onMenuKey(code: string): void {
    const count = this.items.length;
    if (Ending.PREVIOUS_KEYS.includes(code))
      this.select((this.selected - 1 + count) % count);
    else if (Ending.NEXT_KEYS.includes(code))
      this.select((this.selected + 1) % count);
    else if (Ending.SELECT_KEYS.includes(code)) this.choose(this.selected);
  }

  private readonly onKeyUp = (event: KeyboardEvent): void => {
    event.preventDefault();
    event.stopImmediatePropagation();
    if (event.code === 'Space') this.isFast = false;
    if (event.code === 'Escape') this.skipHeld = 0;
  };

  private readonly onBlur = (): void => {
    this.isFast = false;
    this.skipHeld = 0;
  };
}
