import './systemMenu.scss';
import { NOTICES } from '../../../Config/hud';
import { KEY_BINDINGS } from '../../../Config/input';
import { QUALITY_OPTIONS, QUALITY_TIER_ORDER } from '../../../Config/quality';
import { SYSTEM_MENU } from '../../../Config/systemMenu';
import type { FoliageChoice, QualityChoice } from '../../../Types/quality';
import type {
  AudioSave,
  ControlGroup,
  LookSave,
  MinimapMode,
  SaveSummary,
  SystemMenuEvents,
  SystemMenuParts,
  SystemPage,
  VolumeName,
} from '../../../Types/systemMenu';
import EventEmitter from '../../Core/EventEmitter';
import type Quality from '../../Core/Quality';
import type Time from '../../Core/Time';
import type Viewport from '../../Core/Viewport';
import { linkIcons } from '../../Utils/icons';
import { keyLabel } from '../../Utils/keyLabel';
import { clonePart, elementFromTemplate } from '../../Utils/template';
import template from './systemMenu.html?raw';

export default class SystemMenu {
  private readonly element: HTMLElement;
  private readonly list: HTMLElement;
  private readonly content: HTMLElement;
  private readonly heading: HTMLElement;
  private readonly modal: HTMLElement;
  private readonly links: HTMLButtonElement[];
  private readonly quality: Quality;
  private readonly time: Time;
  private readonly viewport: Viewport;
  private audio: AudioSave;
  private look: LookSave;
  private minimap: MinimapMode;
  private hints: boolean;
  private summary: SaveSummary | null;
  private page: number;
  private isOpenValue: boolean;
  private isAskingReset: boolean;
  private fpsTimer: number;

  public readonly events: EventEmitter<SystemMenuEvents>;

  public constructor(parts: SystemMenuParts) {
    this.element = elementFromTemplate(template, 'SystemMenu');
    this.list = this.part('.system-menu-list');
    this.content = this.part('.system-menu-content');
    this.heading = this.part('.system-menu-head h2');
    this.modal = this.part('.system-menu-modal');
    this.quality = parts.quality;
    this.time = parts.time;
    this.viewport = parts.viewport;
    this.audio = parts.audio;
    this.look = parts.look;
    this.minimap = parts.minimap;
    this.hints = parts.hints;
    this.summary = null;
    this.page = 0;
    this.isOpenValue = false;
    this.isAskingReset = false;
    this.fpsTimer = 0;
    this.events = new EventEmitter();
    linkIcons(this.element);
    this.links = this.setLinks();
    this.setListeners();
    document.body.appendChild(this.element);
  }

  public get isOpen(): boolean {
    return this.isOpenValue;
  }

  public set audioSettings(audio: AudioSave) {
    this.audio = audio;
  }

  public setInventoryDot(isOn: boolean): void {
    this.element
      .querySelector('[data-jump="inventory"]')
      ?.classList.toggle('has-new', isOn);
  }

  public show(summary: SaveSummary): void {
    if (this.isOpenValue) return;
    this.isOpenValue = true;
    this.summary = summary;
    this.element.classList.add('open');
    document.body.classList.add('menu-open');
    window.addEventListener('keydown', this.onKey, true);
    this.quality.events.on('changed', this.onQuality);
    this.showRescue(summary.canRescue);
    this.render();
  }

  public hide(): void {
    if (!this.isOpenValue) return;
    this.isOpenValue = false;
    this.isAskingReset = false;
    this.askExit(false);
    this.stopFps();
    this.element.classList.remove('open');
    document.body.classList.remove('menu-open');
    window.removeEventListener('keydown', this.onKey, true);
    this.quality.events.off('changed', this.onQuality);
    this.events.emit('closed');
  }

  public destroy(): void {
    this.hide();
    this.events.destroy();
    this.element.remove();
  }

  private part(selector: string): HTMLElement {
    const found = this.element.querySelector<HTMLElement>(selector);
    if (!found) throw new Error(`SystemMenu template has no ${selector}`);
    return found;
  }

  private clone(name: string): DocumentFragment {
    const found = this.element.querySelector(`template[data-part="${name}"]`);
    if (!(found instanceof HTMLTemplateElement)) {
      throw new Error(`SystemMenu template has no ${name} part`);
    }
    const copy = found.content.cloneNode(true);
    if (!(copy instanceof DocumentFragment)) {
      throw new Error(`SystemMenu ${name} part did not copy`);
    }
    linkIcons(copy);
    return copy;
  }

  private cloneOne(name: string): HTMLElement {
    const element = clonePart(this.element, name, 'SystemMenu');
    linkIcons(element);
    return element;
  }

  private setLinks(): HTMLButtonElement[] {
    const links = SYSTEM_MENU.pages.map((page, index) => {
      const link = this.cloneOne('link');
      const use = link.querySelector('use');
      const label = link.querySelector('span');
      if (!(link instanceof HTMLButtonElement) || !use || !label) {
        throw new Error('SystemMenu link part is missing parts');
      }
      use.setAttribute('href', `${NOTICES.iconSheet}#${page.icon}`);
      label.textContent = page.title;
      link.dataset.page = String(index);
      return link;
    });
    this.list.replaceChildren(...links);
    return links;
  }

  private setListeners(): void {
    this.element.addEventListener('click', this.onClick);
    this.content.addEventListener('input', this.onSlide);
  }

  private get current(): SystemPage {
    const page = SYSTEM_MENU.pages[this.page];
    if (!page) throw new Error(`SystemMenu has no page ${String(this.page)}`);
    return page;
  }

  private go(index: number): void {
    const count = SYSTEM_MENU.pages.length;
    this.page = (index + count) % count;
    this.isAskingReset = false;
    this.render();
  }

  private render(): void {
    const page = this.current;
    for (const [index, link] of this.links.entries()) {
      link.classList.toggle('selected', index === this.page);
    }
    this.heading.textContent = page.title;
    this.stopFps();
    this.content.scrollTop = 0;
    switch (page.name) {
      case 'audio':
        this.renderAudio();
        break;
      case 'graphics':
        this.renderGraphics();
        break;
      case 'interface':
        this.renderInterface();
        break;
      case 'controls':
        this.renderControls();
        break;
      case 'progress':
        this.renderProgress();
        break;
    }
  }

  private renderAudio(): void {
    const page = this.clone('audio');
    const master = page.querySelector('.system-menu-master');
    const mix = page.querySelector('.system-menu-mix');
    if (!master || !mix) {
      throw new Error('SystemMenu audio part is missing parts');
    }
    master.replaceWith(
      this.volumeSlider('master', 'Master volume', SYSTEM_MENU.text.masterHelp),
    );
    mix.replaceWith(
      ...SYSTEM_MENU.volumes.map((volume) =>
        this.volumeSlider(volume.name, volume.label, volume.help),
      ),
    );
    this.content.replaceChildren(page);
    this.syncAudio();
  }

  private volumeSlider(
    name: VolumeName,
    label: string,
    help: string,
  ): HTMLElement {
    const { row, input } = this.slider(label, help);
    input.dataset.volume = name;
    return row;
  }

  private slider(
    label: string,
    help: string,
  ): { readonly row: HTMLElement; readonly input: HTMLInputElement } {
    const row = this.cloneOne('slider');
    const text = row.querySelector('.system-menu-text span');
    const note = row.querySelector('.system-menu-text small');
    const input = row.querySelector('input');
    if (!text || !note || !input)
      throw new Error('SystemMenu slider part is missing parts');
    note.textContent = help;
    text.textContent = label;
    return { row, input };
  }

  private syncAudio(): void {
    for (const input of this.content.querySelectorAll<HTMLInputElement>(
      'input[data-volume]',
    )) {
      const name = SystemMenu.volumeName(input.dataset.volume);
      if (!name) continue;
      SystemMenu.showPercent(input, Math.round(this.audio.volumes[name] * 100));
      input
        .closest('.system-menu-row')
        ?.classList.toggle('off', this.audio.isMuted);
    }
    for (const button of this.content.querySelectorAll<HTMLElement>(
      '[data-mute]',
    )) {
      button.classList.toggle(
        'on',
        (button.dataset.mute === 'true') === this.audio.isMuted,
      );
    }
  }

  private renderGraphics(): void {
    const page = this.clone('graphics');
    const qualityList = page.querySelector('[data-list="quality"]');
    const foliageList = page.querySelector('[data-list="foliage"]');
    if (!qualityList || !foliageList) {
      throw new Error('SystemMenu graphics part is missing parts');
    }
    qualityList.replaceChildren(...this.qualityChoices());
    foliageList.replaceChildren(...this.foliageChoices());
    this.content.replaceChildren(page);
    this.fillGraphicsNotes();
    this.showFps();
    this.fpsTimer = window.setInterval(
      this.showFps,
      SYSTEM_MENU.text.fpsRefresh * 1000,
    );
  }

  private qualityChoices(): HTMLElement[] {
    const { choice, tier, guess } = this.quality;
    const used = choice === 'auto' ? tier : guess;
    const usedLabel =
      QUALITY_OPTIONS.find((option) => option.tier === used)?.label ?? '';
    const auto = this.choice(
      SystemMenu.autoLabel(usedLabel),
      choice === 'auto',
    );
    auto.dataset.quality = 'auto';
    const tiers = QUALITY_OPTIONS.map((option) => {
      const button = this.choice(option.label, option.tier === choice);
      button.dataset.quality = option.tier;
      return button;
    });
    return [auto, ...tiers];
  }

  private foliageChoices(): HTMLElement[] {
    const { foliageChoice, foliageReach } = this.quality;
    const reachLabel =
      SYSTEM_MENU.foliage.find((option) => option.choice === foliageReach)
        ?.label ?? '';
    return SYSTEM_MENU.foliage.map((option) => {
      const isSelected = option.choice === foliageChoice;
      const label =
        option.choice === 'auto' && isSelected
          ? SystemMenu.autoLabel(reachLabel)
          : option.label;
      const button = this.choice(label, isSelected);
      button.dataset.foliage = option.choice;
      return button;
    });
  }

  private choice(label: string, isSelected: boolean): HTMLElement {
    const button = this.cloneOne('option');
    button.textContent = label;
    button.classList.toggle('on', isSelected);
    return button;
  }

  private fillGraphicsNotes(): void {
    const { choice } = this.quality;
    const { autoNote } = SYSTEM_MENU.text;
    const { width, height, dpr } = this.viewport;
    const fill = (selector: string, text: string): void => {
      const field = this.content.querySelector(selector);
      if (field) field.textContent = text;
    };
    fill(
      '[data-note="quality"]',
      QUALITY_OPTIONS.find((option) => option.tier === choice)?.note ??
        autoNote,
    );
    fill(
      '[data-fact="resolution"]',
      `${String(Math.floor(width * dpr))} × ${String(Math.floor(height * dpr))}`,
    );
  }

  private stopFps(): void {
    window.clearInterval(this.fpsTimer);
    this.fpsTimer = 0;
  }

  private renderInterface(): void {
    const page = this.clone('interface');
    const cards = page.querySelector('.system-menu-cards');
    if (!cards) throw new Error('SystemMenu interface part is missing parts');
    cards.replaceChildren(
      ...SYSTEM_MENU.minimap.map((option) => {
        const card = this.cloneOne('minimap');
        const name = card.querySelector('b');
        const preview = card.querySelector('.minimap-preview');
        const note = card.querySelector('small');
        if (name) name.textContent = option.label;
        if (note) note.textContent = option.note;
        preview?.classList.add(option.mode);
        card.dataset.minimap = option.mode;
        card.classList.toggle('selected', option.mode === this.minimap);
        return card;
      }),
    );
    this.content.replaceChildren(page);
    this.syncHints();
  }

  private syncHints(): void {
    for (const button of this.content.querySelectorAll<HTMLElement>(
      '[data-hints]',
    )) {
      button.classList.toggle(
        'on',
        (button.dataset.hints === 'true') === this.hints,
      );
    }
  }

  private renderControls(): void {
    const page = this.clone('controls');
    const binds = page.querySelector('.system-menu-binds');
    const look = page.querySelector('.system-menu-look');
    if (!binds || !look)
      throw new Error('SystemMenu controls part is missing parts');
    look.replaceWith(this.lookSlider());
    binds.replaceChildren(
      ...SYSTEM_MENU.controls.map((group) => this.group(group)),
    );
    this.content.replaceChildren(page);
    this.syncInvert();
  }

  private lookSlider(): HTMLElement {
    const { min, max, step } = SYSTEM_MENU.look;
    const { lookLabel, lookHelp } = SYSTEM_MENU.text;
    const { row, input } = this.slider(lookLabel, lookHelp);
    input.dataset.look = 'sensitivity';
    input.min = String(min * 100);
    input.max = String(max * 100);
    input.step = String(step * 100);
    SystemMenu.showPercent(input, Math.round(this.look.sensitivity * 100));
    return row;
  }

  private syncInvert(): void {
    for (const button of this.content.querySelectorAll<HTMLElement>(
      '[data-invert]',
    )) {
      button.classList.toggle(
        'on',
        (button.dataset.invert === 'true') === this.look.isInverted,
      );
    }
  }

  private group(group: ControlGroup): HTMLElement {
    const element = this.cloneOne('group');
    const title = element.querySelector('.system-menu-section');
    if (title) title.textContent = group.title;
    for (const bind of group.binds) {
      const row = this.cloneOne('bind');
      const [key, label] = row.children;
      if (key) {
        key.textContent = bind.action
          ? keyLabel(KEY_BINDINGS[bind.action][0])
          : (bind.keys ?? '');
      }
      if (label) label.textContent = bind.label;
      element.append(row);
    }
    return element;
  }

  private renderProgress(): void {
    const page = this.clone('progress');
    const summary = this.summary;
    const fill = (name: string, text: string): void => {
      const field = page.querySelector(`[data-save="${name}"]`);
      if (field) field.textContent = text;
    };
    if (summary) {
      const isFar = summary.travelled >= 1000;
      fill('keys', String(summary.keys));
      fill('keyTotal', `of ${String(summary.keyTotal)}`);
      fill('explored', `${String(summary.explored)}%`);
      fill('exploredOf', 'of the island');
      fill('outfits', String(summary.outfits));
      fill('outfitTotal', `of ${String(summary.outfitTotal)}`);
      fill(
        'distance',
        isFar
          ? (summary.travelled / 1000).toFixed(1)
          : String(Math.round(summary.travelled)),
      );
      fill('distanceUnit', isFar ? 'km' : 'm');
      fill('regions', String(summary.regionsOpen));
      fill('regionTotal', `of ${String(summary.regionTotal)}`);
      fill('season', summary.season);
      fill('day', `day ${String(summary.day)}`);
    }
    this.content.replaceChildren(page);
    this.showReset();
  }

  private showRescue(canRescue: boolean): void {
    const button = this.part('.system-menu-rescue');
    button.classList.toggle('disabled', !canRescue);
    button.setAttribute('aria-disabled', String(!canRescue));
    const note = button.querySelector('small');
    if (note) {
      note.textContent = canRescue
        ? SYSTEM_MENU.text.rescueReady
        : SYSTEM_MENU.text.rescueBlocked;
    }
  }

  private showReset(): void {
    const danger = this.content.querySelector('.system-menu-danger');
    const text = danger?.querySelector('small');
    danger?.classList.toggle('asking', this.isAskingReset);
    if (text) {
      text.textContent = this.isAskingReset
        ? SYSTEM_MENU.text.resetAsk
        : SYSTEM_MENU.text.resetIdle;
    }
  }

  private askExit(isAsking: boolean): void {
    this.modal.classList.toggle('open', isAsking);
  }

  private setAudio(audio: AudioSave): void {
    this.audio = audio;
    this.events.emit('audio', audio);
  }

  private setLook(look: LookSave): void {
    this.look = look;
    this.events.emit('look', look);
  }

  private jump(target: 'map' | 'inventory'): void {
    this.hide();
    this.events.emit('jump', target);
  }

  private act(action: string): void {
    switch (action) {
      case 'exit':
        this.askExit(true);
        break;
      case 'stay':
        this.askExit(false);
        break;
      case 'title':
        this.hide();
        this.events.emit('title');
        break;
      case 'reset':
      case 'reset-no':
        this.isAskingReset = action === 'reset';
        this.showReset();
        break;
      case 'reset-yes':
        this.events.emit('reset');
        break;
      case 'rescue':
        if (!this.summary?.canRescue) break;
        this.hide();
        this.events.emit('rescue');
        break;
    }
  }

  private readonly onClick = (event: MouseEvent): void => {
    if (!(event.target instanceof Element)) return;
    if (event.target === this.modal) {
      this.askExit(false);
      return;
    }
    const hit = event.target.closest<HTMLElement>(
      '[data-page], [data-jump], [data-act], [data-mute], [data-quality], [data-foliage], [data-minimap], [data-hints], [data-invert]',
    );
    if (!hit) return;
    const { page, jump, act, mute, quality, foliage, minimap, hints, invert } =
      hit.dataset;
    if (page !== undefined) this.go(Number(page));
    else if (jump === 'map' || jump === 'inventory') this.jump(jump);
    else if (act !== undefined) this.act(act);
    else if (mute !== undefined) {
      this.setAudio({ ...this.audio, isMuted: mute === 'true' });
      this.syncAudio();
    } else if (quality !== undefined && SystemMenu.isQualityChoice(quality)) {
      this.quality.choice = quality;
    } else if (foliage !== undefined && SystemMenu.isFoliageChoice(foliage)) {
      this.quality.foliageChoice = foliage;
    } else if (minimap === 'rotate' || minimap === 'fixed') {
      this.minimap = minimap;
      this.events.emit('minimap', minimap);
      this.render();
    } else if (hints !== undefined) {
      this.hints = hints === 'true';
      this.events.emit('hints', this.hints);
      this.syncHints();
    } else if (invert !== undefined) {
      this.setLook({ ...this.look, isInverted: invert === 'true' });
      this.syncInvert();
    }
  };

  private readonly onSlide = (event: Event): void => {
    if (!(event.target instanceof HTMLInputElement)) return;
    const value = Number(event.target.value);
    SystemMenu.showPercent(event.target, value);
    if (event.target.dataset.look !== undefined) {
      this.setLook({ ...this.look, sensitivity: value / 100 });
      return;
    }
    const name = SystemMenu.volumeName(event.target.dataset.volume);
    if (!name) return;
    this.setAudio({
      ...this.audio,
      volumes: { ...this.audio.volumes, [name]: value / 100 },
    });
  };

  private readonly onQuality = (): void => {
    if (this.current.name === 'graphics') this.render();
  };

  private readonly showFps = (): void => {
    const fact = this.content.querySelector('[data-fact="fps"]');
    if (fact) fact.textContent = `${String(Math.round(this.time.fps))} FPS`;
  };

  private readonly onKey = (event: KeyboardEvent): void => {
    event.preventDefault();
    event.stopImmediatePropagation();
    const isAskingExit = this.modal.classList.contains('open');
    if (event.code === 'Escape') {
      if (isAskingExit) this.askExit(false);
      else if (this.isAskingReset) this.act('reset-no');
      else this.hide();
      return;
    }
    if (isAskingExit && event.code === 'Enter') this.act('title');
    if (isAskingExit || event.repeat) return;
    if (event.code === 'KeyQ') this.jump('inventory');
    else if (event.code === 'KeyE') this.jump('map');
    else if (event.code === 'ArrowDown') this.go(this.page + 1);
    else if (event.code === 'ArrowUp') this.go(this.page - 1);
  };

  private static showPercent(input: HTMLInputElement, percent: number): void {
    const min = Number(input.min);
    const fill = ((percent - min) / (Number(input.max) - min)) * 100;
    input.value = String(percent);
    input.style.setProperty('--fill', `${String(fill)}%`);
    const output = input.nextElementSibling;
    if (output) output.textContent = `${String(percent)}%`;
  }

  private static autoLabel(label: string): string {
    return SYSTEM_MENU.text.autoNow.replace('{label}', label);
  }

  private static volumeName(value: string | undefined): VolumeName | null {
    return value === 'master' ||
      value === 'music' ||
      value === 'ambient' ||
      value === 'effects'
      ? value
      : null;
  }

  private static isQualityChoice(value: string): value is QualityChoice {
    return (
      value === 'auto' ||
      (QUALITY_TIER_ORDER as readonly string[]).includes(value)
    );
  }

  private static isFoliageChoice(value: string): value is FoliageChoice {
    return SYSTEM_MENU.foliage.some((option) => option.choice === value);
  }
}
