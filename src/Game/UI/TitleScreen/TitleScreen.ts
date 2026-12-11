import './titleScreen.scss';
import { ENDING } from '../../../Config/ending';
import { TITLE_SCREEN } from '../../../Config/titleScreen';
import type {
  TitleChoice,
  TitleEvents,
  TitleItem,
  TitleMode,
  TitleView,
} from '../../../Types/titleScreen';
import EventEmitter from '../../Core/EventEmitter';
import {
  clonePart,
  elementFromTemplate,
  templatePart,
} from '../../Utils/template';
import template from './titleScreen.html?raw';

export default class TitleScreen {
  private static readonly CREDITS_STEP = 120; // px the credits list moves per arrow press
  private static readonly NEXT_KEYS = ['ArrowDown', 'KeyS'];
  private static readonly PREVIOUS_KEYS = ['ArrowUp', 'KeyW'];
  private static readonly SWAP_KEYS = [
    'ArrowLeft',
    'ArrowRight',
    'ArrowUp',
    'ArrowDown',
    'KeyA',
    'KeyD',
    'KeyW',
    'KeyS',
  ];

  private readonly element: HTMLElement;
  private readonly menu: HTMLElement;
  private readonly note: HTMLElement;
  private readonly choices: HTMLElement[];
  private items: readonly TitleItem[];
  private selected: number;
  private choice: number; // 0 keeps the save, 1 erases it
  private mode: TitleMode;
  private isOpenValue: boolean;
  private readonly creditsList: HTMLElement;

  public readonly events: EventEmitter<TitleEvents>;

  public constructor() {
    this.element = elementFromTemplate(template, 'TitleScreen');
    this.menu = this.part('.title-screen-menu');
    this.note = this.part('.title-screen-note');
    this.choices = [
      ...this.element.querySelectorAll<HTMLElement>('[data-choice]'),
    ];
    for (const version of this.element.querySelectorAll(
      '.title-screen-version',
    ))
      version.textContent = TITLE_SCREEN.version;
    this.creditsList = this.part('.title-screen-credits-list');
    this.fillCredits();
    this.items = [];
    this.selected = 0;
    this.choice = 0;
    this.mode = 'menu';
    this.isOpenValue = false;
    this.events = new EventEmitter();
    document.body.appendChild(this.element);
    this.setListeners();
  }

  public get isOpen(): boolean {
    return this.isOpenValue;
  }

  public show(view: TitleView): void {
    if (this.isOpenValue) return;
    this.isOpenValue = true;
    this.selected = 0;
    this.items = view.hasSave
      ? [
          { id: 'continue', label: 'Continue', note: view.note },
          { id: 'newGame', label: 'New Game', note: TITLE_SCREEN.newGameNote },
          { id: 'credits', label: 'Credits', note: TITLE_SCREEN.creditsNote },
        ]
      : [
          { id: 'continue', label: 'Begin', note: TITLE_SCREEN.beginNote },
          { id: 'credits', label: 'Credits', note: TITLE_SCREEN.creditsNote },
        ];
    this.setMode('menu');
    this.element.classList.add('open');
    document.body.classList.add('title-open');
  }

  public hide(): void {
    if (!this.isOpenValue) return;
    this.isOpenValue = false;
    this.element.classList.remove('open');
    document.body.classList.remove('title-open');
  }

  public destroy(): void {
    this.hide();
    window.removeEventListener('keydown', this.onKey, true);
    this.events.destroy();
    this.element.remove();
  }

  private fillCredits(): void {
    for (const section of ENDING.roll) {
      const block = clonePart(this.element, 'credit-section', 'TitleScreen');
      templatePart(block, 'h4', HTMLElement, 'TitleScreen').textContent =
        section.title;
      for (const row of section.rows) {
        const line = clonePart(this.element, 'credit-row', 'TitleScreen');
        templatePart(
          line,
          '.title-screen-credit-work',
          HTMLElement,
          'TitleScreen',
        ).textContent = row.work;
        templatePart(
          line,
          '.title-screen-credit-name',
          HTMLElement,
          'TitleScreen',
        ).textContent = row.who;
        templatePart(
          line,
          '.title-screen-credit-licence',
          HTMLElement,
          'TitleScreen',
        ).textContent = row.licence ?? '';
        block.appendChild(line);
      }
      this.creditsList.appendChild(block);
    }
  }

  private part(selector: string): HTMLElement {
    const element = this.element.querySelector(selector);
    if (!(element instanceof HTMLElement)) {
      throw new Error(`TitleScreen template has no ${selector}`);
    }
    return element;
  }

  private setListeners(): void {
    this.menu.addEventListener('click', (event) => {
      const index = TitleScreen.indexOf(event, 'item');
      if (index !== null) this.pick(index);
    });
    this.menu.addEventListener('mousemove', (event) => {
      const index = TitleScreen.indexOf(event, 'item');
      if (index !== null && index !== this.selected) this.select(index);
    });
    for (const button of this.choices) {
      const index = Number(button.dataset.choice);
      button.addEventListener('mouseenter', () => {
        this.selectChoice(index);
      });
      button.addEventListener('click', () => {
        this.pickChoice(index);
      });
    }
    this.part('[data-back]').addEventListener('click', () => {
      this.setMode('menu');
    });
    this.element.addEventListener('pointerdown', (event) => {
      event.stopPropagation();
    });
    window.addEventListener('keydown', this.onKey, true);
  }

  private render(): void {
    this.menu.replaceChildren(
      ...this.items.map((item, index) => {
        const button = document.createElement('button');
        button.className = 'title-screen-item';
        button.classList.toggle('selected', index === this.selected);
        button.dataset.item = String(index);
        button.append(document.createElement('i'), item.label);
        return button;
      }),
    );
    this.note.replaceChildren(
      ...(this.items[this.selected]?.note ?? []).map((part) => {
        if (!part.isBold) return part.text;
        const bold = document.createElement('b');
        bold.textContent = part.text;
        return bold;
      }),
    );
  }

  private setMode(mode: TitleMode): void {
    this.mode = mode;
    this.element.dataset.mode = mode;
    if (mode === 'confirm') this.selectChoice(0);
    this.render();
  }

  private select(index: number): void {
    const count = this.items.length;
    this.selected = (index + count) % count;
    this.render();
  }

  private pick(index: number): void {
    this.selected = index;
    const item = this.items[index];
    if (!item) return;
    this.choose(item.id);
  }

  private choose(id: TitleChoice): void {
    switch (id) {
      case 'continue':
        this.hide();
        this.events.emit('continue');
        return;
      case 'newGame':
        this.setMode('confirm');
        return;
      case 'credits':
        this.creditsList.scrollTop = 0;
        this.setMode('credits');
        return;
    }
  }

  private selectChoice(index: number): void {
    this.choice = index;
    for (const button of this.choices) {
      button.classList.toggle(
        'selected',
        Number(button.dataset.choice) === index,
      );
    }
  }

  private pickChoice(index: number): void {
    if (index === 1) this.events.emit('newGame');
    else this.setMode('menu');
  }

  private readonly onKey = (event: KeyboardEvent): void => {
    if (!this.isOpenValue) return;
    const code = event.code;
    const isPick = (code === 'Enter' || code === 'Space') && !event.repeat;
    event.preventDefault();
    event.stopImmediatePropagation();
    switch (this.mode) {
      case 'credits':
        if (code === 'Escape' || isPick) this.setMode('menu');
        else if (TitleScreen.NEXT_KEYS.includes(code))
          this.creditsList.scrollBy({
            top: TitleScreen.CREDITS_STEP,
            behavior: 'smooth',
          });
        else if (TitleScreen.PREVIOUS_KEYS.includes(code))
          this.creditsList.scrollBy({
            top: -TitleScreen.CREDITS_STEP,
            behavior: 'smooth',
          });
        return;
      case 'confirm':
        if (code === 'Escape') this.setMode('menu');
        else if (isPick) this.pickChoice(this.choice);
        else if (TitleScreen.SWAP_KEYS.includes(code))
          this.selectChoice(1 - this.choice);
        return;
      case 'menu':
        if (TitleScreen.NEXT_KEYS.includes(code))
          this.select(this.selected + 1);
        else if (TitleScreen.PREVIOUS_KEYS.includes(code))
          this.select(this.selected - 1);
        else if (isPick) this.pick(this.selected);
        return;
    }
  };

  private static indexOf(event: MouseEvent, key: string): number | null {
    if (!(event.target instanceof Element)) return null;
    const target = event.target.closest<HTMLElement>(`[data-${key}]`);
    const value = target?.dataset[key];
    return value === undefined ? null : Number(value);
  }
}
