import './photoView.scss';
import { PHOTO } from '../../../Config/photo';
import type {
  PhotoCaption,
  PhotoChoice,
  PhotoChoiceName,
  PhotoDial,
  PhotoDialRange,
  PhotoLook,
  PhotoSheet,
  PhotoTab,
  PhotoTabId,
  PhotoViewEvents,
} from '../../../Types/photo';
import EventEmitter from '../../Core/EventEmitter';
import { iconHref } from '../../Utils/icons';
import { paintPhotoStamp } from '../../Utils/photoStamp';
import {
  clonePart,
  elementFromTemplate,
  templatePart,
} from '../../Utils/template';
import template from './photoView.html?raw';

export default class PhotoView {
  private static readonly NAME = 'PhotoView';
  private static readonly TILE_ASPECT = 1.75;
  private static readonly COLUMNS = 3;
  private static readonly FADE = 0.12; // share of the time a note takes to fade in, and again to fade out

  private readonly element: HTMLElement;
  private readonly drawer: HTMLElement;
  private readonly barTab: HTMLElement;
  private readonly body: HTMLElement;
  private readonly flashPane: HTMLElement;
  private readonly print: HTMLElement;
  private readonly printImage: HTMLImageElement;
  private readonly note: HTMLElement;
  private readonly stamp: HTMLCanvasElement;
  private readonly tabs: Map<PhotoTabId, HTMLElement>;
  private readonly sections: Map<PhotoTabId, HTMLElement>;
  private readonly choices: Map<PhotoChoiceName, Map<string, HTMLElement>>;
  private readonly dials: Map<PhotoDial, HTMLElement>;
  private readonly words: HTMLInputElement;
  private readonly rearrange: HTMLElement;
  private lookValue: PhotoLook;
  private caption: PhotoCaption | null;
  private tab: PhotoTabId;
  private isOpenValue: boolean;
  private isDrawerOpen: boolean;
  private isBarOpen: boolean;

  public readonly events: EventEmitter<PhotoViewEvents>;

  public constructor() {
    this.element = elementFromTemplate(template, PhotoView.NAME);
    this.drawer = this.part('.photo-dock .photo-drawer');
    this.barTab = this.part('.photo-bar .photo-drawer');
    this.body = this.part('.photo-body');
    this.flashPane = this.part('.photo-flash');
    this.print = this.part('.photo-print');
    this.printImage = templatePart(
      this.print,
      'img',
      HTMLImageElement,
      PhotoView.NAME,
    );
    this.note = this.part('.photo-note');
    this.stamp = templatePart(
      this.element,
      '.photo-stamp',
      HTMLCanvasElement,
      PhotoView.NAME,
    );
    this.lookValue = PHOTO.look;
    this.caption = null;
    this.tab = 'filter';
    this.isOpenValue = false;
    this.isDrawerOpen = true;
    this.isBarOpen = true;
    this.events = new EventEmitter();
    this.tabs = new Map();
    this.sections = new Map();
    this.choices = new Map();
    this.dials = new Map();
    this.words = this.createWords();
    this.rearrange = clonePart(this.element, 'rearrange', PhotoView.NAME);
    for (const tab of PHOTO.tabs) this.createTab(tab);
    this.part('.photo-settings').append(...this.createDials(PHOTO.cameraDials));
    this.openTab(this.tab);
    this.setListeners();
    document.body.appendChild(this.element);
  }

  public set look(look: PhotoLook) {
    this.sync(look);
  }

  public show(look: PhotoLook, caption: PhotoCaption): void {
    this.caption = caption;
    if (this.isOpenValue) return;
    this.isOpenValue = true;
    this.element.classList.add('open');
    this.setDrawer(true);
    this.setBar(true);
    this.sync(look);
    document.body.classList.add('photo-open');
    this.openTab(this.tab);
    window.addEventListener('keydown', this.onKey, true);
    window.addEventListener('resize', this.paintStamp);
  }

  public hide(): void {
    if (!this.isOpenValue) return;
    this.isOpenValue = false;
    for (const part of [this.flashPane, this.print, this.note])
      for (const animation of part.getAnimations()) animation.cancel();
    this.element.classList.remove('open');
    document.body.classList.remove('photo-open');
    window.removeEventListener('keydown', this.onKey, true);
    window.removeEventListener('resize', this.paintStamp);
    this.words.blur();
  }

  public flash(): void {
    this.flashPane.animate({ opacity: [0.95, 0] }, { duration: 420 });
  }

  public showPrint(url: string): void {
    this.printImage.src = url;
    this.print.animate(
      [
        { opacity: 0, transform: 'scale(1.6) rotate(0deg)' },
        { opacity: 1, transform: 'scale(1) rotate(2deg)', offset: 0.16 },
        { opacity: 1, transform: 'scale(1) rotate(2deg)', offset: 0.86 },
        { opacity: 0, transform: 'scale(0.9) rotate(2deg)' },
      ],
      { duration: PHOTO.printTime * 1000, easing: 'ease-out' },
    );
  }

  public showNote(text: string, isWarning = false): void {
    this.note.textContent = text;
    this.note.classList.toggle('warn', isWarning);
    const { FADE } = PhotoView;
    this.note.animate(
      { opacity: [0, 1, 1, 0], offset: [0, FADE, 1 - FADE, 1] },
      { duration: PHOTO.printTime * 1000 },
    );
  }

  public showPreviews(sheet: PhotoSheet): void {
    const { columns, width, height } = sheet;
    const buttons =
      this.choices.get(sheet.name) ?? new Map<string, HTMLElement>();
    let index = 0;
    for (const button of buttons.values()) {
      const tile = templatePart(
        button,
        'canvas',
        HTMLCanvasElement,
        PhotoView.NAME,
      );
      const share = Math.min(1, (height * PhotoView.TILE_ASPECT) / width);
      tile.width = Math.round(width * share);
      tile.height = Math.round(tile.width / PhotoView.TILE_ASPECT);
      tile
        .getContext('2d')
        ?.drawImage(
          sheet.canvas,
          (index % columns) * width + (width - tile.width) / 2,
          Math.floor(index / columns) * height + (height - tile.height) / 2,
          tile.width,
          tile.height,
          0,
          0,
          tile.width,
          tile.height,
        );
      index++;
    }
  }

  public destroy(): void {
    this.hide();
    this.events.destroy();
    this.element.remove();
  }

  private part(selector: string): HTMLElement {
    return templatePart(this.element, selector, HTMLElement, PhotoView.NAME);
  }

  private createTab(tab: PhotoTab): void {
    const { id, label, icon, choice } = tab;
    const button = clonePart(this.element, 'tab', PhotoView.NAME);
    button.title = label;
    templatePart(button, 'use', SVGUseElement, PhotoView.NAME).setAttribute(
      'href',
      iconHref(icon),
    );
    button.addEventListener('click', () => {
      this.openTab(id);
    });
    this.tabs.set(id, button);
    this.part('.photo-tabs').append(button);

    const section = clonePart(this.element, 'section', PhotoView.NAME);
    if (choice)
      templatePart(
        section,
        '.photo-choices',
        HTMLElement,
        PhotoView.NAME,
      ).append(...this.createChoices(choice));
    templatePart(section, '.photo-dials', HTMLElement, PhotoView.NAME).append(
      ...this.createDials(tab.dials),
    );
    if (id === 'effect') {
      this.rearrange.dataset.act = 'rearrange';
      section.append(this.rearrange);
    }
    if (id === 'stamp') {
      const wordsField = this.words.closest('label');
      if (wordsField) section.append(wordsField);
    }
    this.sections.set(id, section);
    this.body.append(section);
  }

  private createChoices(name: PhotoChoiceName): HTMLElement[] {
    const buttons = new Map<string, HTMLElement>();
    for (const { id, label, swatch } of PhotoView.choicesOf(name)) {
      const button = clonePart(this.element, 'choice', PhotoView.NAME);
      templatePart(button, 'span', HTMLElement, PhotoView.NAME).textContent =
        label;
      if (name === 'stamp') button.classList.add('plain');
      else
        templatePart(
          button,
          'canvas',
          HTMLCanvasElement,
          PhotoView.NAME,
        ).style.background = swatch;
      button.addEventListener('click', () => {
        this.choose(name, id);
      });
      buttons.set(id, button);
    }
    this.choices.set(name, buttons);
    return [...buttons.values()];
  }

  private createDials(names: readonly PhotoDial[]): HTMLElement[] {
    return PHOTO.dials
      .filter(({ name }) => names.includes(name))
      .map((range) => this.createDial(range));
  }

  private createDial(range: PhotoDialRange): HTMLElement {
    const dial = clonePart(this.element, 'dial', PhotoView.NAME);
    templatePart(dial, 'span', HTMLElement, PhotoView.NAME).textContent =
      range.label;
    const input = PhotoView.inputOf(dial);
    input.min = String(range.min);
    input.max = String(range.max);
    input.step = String(range.step);
    input.addEventListener('input', () => {
      this.change({ [range.name]: Number(input.value) });
    });
    const leave = (): void => {
      input.blur();
    };
    input.addEventListener('change', leave);
    input.addEventListener('click', leave);
    this.dials.set(range.name, dial);
    return dial;
  }

  private createWords(): HTMLInputElement {
    const input = PhotoView.inputOf(
      clonePart(this.element, 'words', PhotoView.NAME),
    );
    input.maxLength = PHOTO.wordLimit;
    input.addEventListener('input', () => {
      const { stamp } = this.lookValue;
      this.change({
        words: input.value,
        stamp: input.value && stamp === 'none' ? 'date' : stamp,
      });
    });
    return input;
  }

  private setListeners(): void {
    this.element.addEventListener('click', this.onClick);
  }

  private openTab(id: PhotoTabId): void {
    this.tab = id;
    for (const [name, button] of this.tabs)
      button.classList.toggle('selected', name === id);
    for (const [name, section] of this.sections) section.hidden = name !== id;
    const tab = PHOTO.tabs.find((entry) => entry.id === id);
    this.part('.photo-title b').textContent = tab?.label ?? '';
    this.body.scrollTop = 0;
    this.requestPreviews();
  }

  private requestPreviews(): void {
    const choice = PHOTO.tabs.find(({ id }) => id === this.tab)?.choice ?? null;
    const isShown = this.isDrawerOpen && choice !== 'stamp';
    this.events.emit('previews', isShown ? choice : null);
  }

  private choose(name: PhotoChoiceName, id: string): void {
    if (this.lookValue[name] !== id) this.change({ [name]: id });
  }

  private change(part: Partial<PhotoLook>): void {
    this.sync({ ...this.lookValue, ...part });
    this.events.emit('look', this.lookValue);
  }

  private sync(look: PhotoLook): void {
    this.lookValue = look;
    for (const [name, buttons] of this.choices)
      for (const [id, button] of buttons)
        button.classList.toggle('selected', id === look[name]);
    for (const range of PHOTO.dials) {
      const dial = this.dials.get(range.name);
      if (!dial) continue;
      const value = look[range.name];
      const input = PhotoView.inputOf(dial);
      input.value = String(value);
      input.style.setProperty(
        '--fill',
        `${String(((value - range.min) / (range.max - range.min)) * 100)}%`,
      );
      templatePart(dial, 'output', HTMLElement, PhotoView.NAME).textContent =
        PhotoView.valueText(range, value);
    }
    this.dials.get('strength')?.classList.toggle('off', look.filter === 'none');
    const hasEffect = look.effect !== 'none';
    const hasPieces = hasEffect && look.effect !== 'speed';
    this.dials.get('amount')?.classList.toggle('off', !hasEffect);
    this.dials.get('size')?.classList.toggle('off', !hasPieces);
    this.rearrange.hidden = !hasEffect;
    if (this.words.value !== look.words) this.words.value = look.words;
    this.paintStamp();
  }

  private stepTab(by: number): void {
    const { tabs } = PHOTO;
    const index = tabs.findIndex(({ id }) => id === this.tab);
    const next = tabs[(index + by + tabs.length) % tabs.length];
    if (next) this.openTab(next.id);
  }

  private stepChoice(by: number): void {
    const name = PHOTO.tabs.find(({ id }) => id === this.tab)?.choice;
    if (!name) return;
    const choices = PhotoView.choicesOf(name);
    const index = choices.findIndex(({ id }) => id === this.lookValue[name]);
    const next = choices[index + by];
    if (!next) return;
    this.choose(name, next.id);
    const button = this.choices.get(name)?.get(next.id);
    if (button) this.scrollTo(button);
  }

  private scrollTo(button: HTMLElement): void {
    const { body } = this;
    const list = body.getBoundingClientRect();
    const tile = button.getBoundingClientRect();
    if (tile.top < list.top) body.scrollTop -= list.top - tile.top;
    else if (tile.bottom > list.bottom)
      body.scrollTop += tile.bottom - list.bottom;
  }

  private setDrawer(isDrawerOpen: boolean): void {
    this.isDrawerOpen = isDrawerOpen;
    this.element.classList.toggle('drawer-closed', !isDrawerOpen);
    PhotoView.label(
      this.drawer,
      isDrawerOpen ? 'Close menu' : 'Open menu',
      isDrawerOpen,
    );
    this.requestPreviews();
  }

  private setBar(isBarOpen: boolean): void {
    this.isBarOpen = isBarOpen;
    this.element.classList.toggle('bar-closed', !isBarOpen);
    PhotoView.label(
      this.barTab,
      isBarOpen ? 'Hide camera controls' : 'Show camera controls',
      isBarOpen,
    );
  }

  private act(action: string | undefined): void {
    switch (action) {
      case 'shutter':
        this.events.emit('shutter');
        break;
      case 'drawer':
        this.setDrawer(!this.isDrawerOpen);
        break;
      case 'bar':
        this.setBar(!this.isBarOpen);
        break;
      case 'previous':
        this.stepTab(-1);
        break;
      case 'next':
        this.stepTab(1);
        break;
      case 'rearrange':
        this.change({ seed: this.lookValue.seed + 1 });
        break;
      case 'reset':
        this.events.emit('reset');
        break;
      case 'album':
        this.events.emit('album');
        break;
      case 'close':
        this.events.emit('closed');
        break;
      case undefined:
      default:
        break;
    }
  }

  private readonly paintStamp = (): void => {
    const { stamp, caption } = this;
    const context = stamp.getContext('2d');
    if (!this.isOpenValue || !context || !caption) return;
    stamp.width = Math.round(stamp.clientWidth * window.devicePixelRatio);
    stamp.height = Math.round(stamp.clientHeight * window.devicePixelRatio);
    paintPhotoStamp(context, this.lookValue, caption);
  };

  private readonly onClick = (event: MouseEvent): void => {
    if (!(event.target instanceof Element)) return;
    const button = event.target.closest<HTMLElement>('button');
    if (!button) return;
    button.blur();
    this.act(button.dataset.act);
  };

  private readonly onKey = (event: KeyboardEvent): void => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const { code } = event;
    if (event.target === this.words) {
      if (code === 'Enter' || code === 'Escape') this.words.blur();
      event.stopImmediatePropagation();
      return;
    }
    const step = PhotoView.stepOf(code);
    if (step !== 0) this.stepChoice(step);
    else {
      const action = PhotoView.actionOf(code);
      if (!action) return;
      if (!event.repeat) this.act(action);
    }
    event.preventDefault();
    event.stopImmediatePropagation();
  };

  private static label(
    button: HTMLElement,
    label: string,
    isExpanded: boolean,
  ): void {
    button.title = label;
    button.setAttribute('aria-label', label);
    button.setAttribute('aria-expanded', String(isExpanded));
  }

  private static stepOf(code: string): number {
    switch (code) {
      case 'ArrowLeft':
        return -1;
      case 'ArrowRight':
        return 1;
      case 'ArrowUp':
        return -PhotoView.COLUMNS;
      case 'ArrowDown':
        return PhotoView.COLUMNS;
      default:
        return 0;
    }
  }

  private static actionOf(code: string): string | undefined {
    switch (code) {
      case 'Space':
      case 'Enter':
        return 'shutter';
      case 'KeyQ':
        return 'previous';
      case 'KeyE':
        return 'next';
      case 'KeyR':
        return 'reset';
      case 'KeyG':
        return 'album';
      case 'KeyC':
      case 'Escape':
        return 'close';
      default:
        return undefined;
    }
  }

  private static choicesOf(
    name: PhotoChoiceName,
  ): readonly PhotoChoice<string>[] {
    switch (name) {
      case 'filter':
        return PHOTO.filters;
      case 'frame':
        return PHOTO.frames;
      case 'effect':
        return PHOTO.effects;
      case 'stamp':
        return PHOTO.stamps;
    }
  }

  private static inputOf(dial: HTMLElement): HTMLInputElement {
    return templatePart(dial, 'input', HTMLInputElement, PhotoView.NAME);
  }

  private static valueText({ unit }: PhotoDialRange, value: number): string {
    switch (unit) {
      case 'percent':
        return `${String(Math.round(value * 100))}%`;
      case 'signed':
        return `${value > 0 ? '+' : ''}${String(Math.round(value * 100))}`;
      case 'times':
        return `${value.toFixed(1)}×`;
      case 'degrees':
        return `${String(Math.round(value))}°`;
    }
  }
}
