import './systemMenu.scss';
import { NOTICES } from '../../../Config/hud';
import { KEY_BINDINGS } from '../../../Config/input';
import {
  FOLIAGE_REACHES,
  QUALITY_OPTIONS,
  QUALITY_TIER_ORDER,
} from '../../../Config/quality';
import { SYSTEM_MENU } from '../../../Config/systemMenu';
import type { FoliageChoice, QualityChoice } from '../../../Types/quality';
import type {
  AudioSave,
  ControlGroup,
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
  private static readonly FARTHEST = FOLIAGE_REACHES.veryFar.reach; // m, the reach that fills the disc

  private readonly element: HTMLElement;
  private readonly list: HTMLElement;
  private readonly content: HTMLElement;
  private readonly heading: HTMLElement;
  private readonly sub: HTMLElement;
  private readonly help: HTMLElement;
  private readonly modal: HTMLElement;
  private readonly links: HTMLButtonElement[];
  private readonly quality: Quality;
  private readonly time: Time;
  private readonly viewport: Viewport;
  private audio: AudioSave;
  private minimap: MinimapMode;
  private hints: boolean;
  private summary: SaveSummary | null;
  private page: number;
  private isOpenValue: boolean;
  private isAskingReset: boolean;
  private fpsTimer: number; // setInterval id, 0 while the Graphics page is not up

  public readonly events: EventEmitter<SystemMenuEvents>;

  public constructor(parts: SystemMenuParts) {
    this.element = elementFromTemplate(template, 'SystemMenu');
    this.list = this.part('.system-menu-list');
    this.content = this.part('.system-menu-content');
    this.heading = this.part('.system-menu-head h2');
    this.sub = this.part('.system-menu-head p');
    this.help = this.part('.system-menu-help span');
    this.modal = this.part('.system-menu-modal');
    this.quality = parts.quality;
    this.time = parts.time;
    this.viewport = parts.viewport;
    this.audio = parts.audio;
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
    this.content.addEventListener('mouseover', this.onHelp);
    this.content.addEventListener('mouseleave', this.onHelpLeave);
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
    this.sub.textContent = page.sub;
    this.help.textContent = page.help;
    this.stopFps();
    this.content.classList.toggle('compact', page.name === 'interface');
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
    const mute = page.querySelector<HTMLElement>('[data-help="mute"]');
    const master = page.querySelector('.system-menu-master');
    const mix = page.querySelector('.system-menu-mix');
    if (!mute || !master || !mix) {
      throw new Error('SystemMenu audio part is missing parts');
    }
    mute.dataset.help = SYSTEM_MENU.text.muteHelp;
    master.replaceWith(
      this.slider('master', 'Master volume', SYSTEM_MENU.text.masterHelp),
    );
    mix.replaceWith(
      ...SYSTEM_MENU.volumes.map((volume) =>
        this.slider(volume.name, volume.label, volume.help),
      ),
    );
    this.content.replaceChildren(page);
    this.syncAudio();
  }

  private slider(name: VolumeName, label: string, help: string): HTMLElement {
    const row = this.cloneOne('slider');
    const text = row.querySelector('.system-menu-row-label');
    const input = row.querySelector('input');
    if (!text || !input)
      throw new Error('SystemMenu slider part is missing parts');
    row.dataset.help = help;
    text.textContent = label;
    input.dataset.volume = name;
    return row;
  }

  private syncAudio(): void {
    for (const input of this.content.querySelectorAll<HTMLInputElement>(
      'input[data-volume]',
    )) {
      const name = SystemMenu.volumeName(input.dataset.volume);
      if (!name) continue;
      SystemMenu.showVolume(input, Math.round(this.audio.volumes[name] * 100));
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
    this.fillGraphicsText();
    this.showFps();
    this.fpsTimer = window.setInterval(
      this.showFps,
      SYSTEM_MENU.text.fpsRefresh * 1000,
    );
  }

  private qualityChoices(): HTMLElement[] {
    const isAuto = this.quality.choice === 'auto';
    const auto = this.choice(SYSTEM_MENU.text.autoLabel, isAuto);
    auto.dataset.quality = 'auto';
    auto.dataset.help = SYSTEM_MENU.text.autoNote;
    const tiers = QUALITY_OPTIONS.map((option, index) => {
      const button = this.choice(
        option.label,
        !isAuto && option.tier === this.quality.choice,
      );
      button.dataset.quality = option.tier;
      button.dataset.help = option.note;
      const pips = button.querySelector('.system-menu-pips');
      pips?.replaceChildren(
        ...Array.from(QUALITY_TIER_ORDER.keys(), (pip) => {
          const mark = document.createElement('u');
          mark.classList.toggle('full', pip <= index);
          return mark;
        }),
      );
      if (option.tier === this.quality.guess) {
        SystemMenu.tag(button, SYSTEM_MENU.text.recommended);
      }
      return button;
    });
    return [auto, ...tiers];
  }

  private foliageChoices(): HTMLElement[] {
    const autoReach = this.quality.foliageReach;
    return SYSTEM_MENU.foliage.map((option) => {
      const button = this.choice(
        option.label,
        option.choice === this.quality.foliageChoice,
      );
      button.dataset.foliage = option.choice;
      button.dataset.help = option.note;
      const reach = button.querySelector<HTMLElement>('.system-menu-reach');
      const disc = reach?.querySelector('i');
      if (!reach || !disc) return button;
      reach.classList.add('shown');
      if (option.choice === 'auto') {
        reach.classList.add('auto');
        disc.textContent = SystemMenu.shortLabel(autoReach);
      } else {
        const scale =
          FOLIAGE_REACHES[option.choice].reach / SystemMenu.FARTHEST;
        reach.style.setProperty('--scale', scale.toFixed(3));
      }
      return button;
    });
  }

  private choice(label: string, isSelected: boolean): HTMLElement {
    const button = this.cloneOne('choice');
    const name = button.querySelector('b');
    if (name) name.textContent = label;
    button.classList.toggle('selected', isSelected);
    return button;
  }

  private fillGraphicsText(): void {
    const isAuto = this.quality.choice === 'auto';
    const tierOption = QUALITY_OPTIONS.find(
      (option) => option.tier === this.quality.tier,
    );
    const qualityNote = this.content.querySelector('[data-note="quality"]');
    if (qualityNote) {
      qualityNote.textContent = isAuto
        ? SYSTEM_MENU.text.autoNote
        : (tierOption?.note ?? '');
    }
    const foliageNote = this.content.querySelector('[data-note="foliage"]');
    if (foliageNote) foliageNote.textContent = this.foliageNote();
    const qualityFact = this.content.querySelector('[data-fact="quality"]');
    if (qualityFact) {
      qualityFact.textContent = `${tierOption?.label ?? ''}${isAuto ? ' (auto)' : ''}`;
    }
    const scaleFact = this.content.querySelector('[data-fact="scale"]');
    if (scaleFact) {
      scaleFact.textContent = `${String(Number(this.viewport.dpr.toFixed(2)))}×`;
    }
  }

  private foliageNote(): string {
    const choice = this.quality.foliageChoice;
    if (choice !== 'auto') {
      return (
        SYSTEM_MENU.foliage.find((option) => option.choice === choice)?.note ??
        ''
      );
    }
    const reach = this.quality.foliageReach;
    const label =
      SYSTEM_MENU.foliage.find((option) => option.choice === reach)?.label ??
      '';
    return SYSTEM_MENU.text.foliageAuto
      .replace('{label}', label)
      .replace('{reach}', String(FOLIAGE_REACHES[reach].reach));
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
        const note = card.querySelector('small');
        const preview = card.querySelector('.minimap-preview');
        if (name) name.textContent = option.label;
        if (note) note.textContent = option.note;
        preview?.classList.add(option.mode);
        card.dataset.minimap = option.mode;
        card.dataset.help = option.note;
        card.classList.toggle('selected', option.mode === this.minimap);
        return card;
      }),
    );
    page.querySelector('[data-list="hints"]')?.replaceChildren(
      ...SYSTEM_MENU.hints.map((option) => {
        const button = this.choice(option.label, option.isOn === this.hints);
        button.dataset.hints = String(option.isOn);
        button.dataset.help = option.note;
        return button;
      }),
    );
    this.content.replaceChildren(page);
  }

  private renderControls(): void {
    const page = this.clone('controls');
    const binds = page.querySelector('.system-menu-binds');
    if (!binds) throw new Error('SystemMenu controls part is missing parts');
    binds.replaceChildren(
      ...SYSTEM_MENU.controls.map((group) => this.group(group)),
    );
    this.content.replaceChildren(page);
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
      fill('keys', String(summary.keys));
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
    const text = danger?.querySelector('p');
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
      '[data-page], [data-jump], [data-act], [data-mute], [data-quality], [data-foliage], [data-minimap], [data-hints]',
    );
    if (!hit) return;
    const { page, jump, act, mute, quality, foliage, minimap, hints } =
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
      this.render();
    }
  };

  private readonly onSlide = (event: Event): void => {
    if (!(event.target instanceof HTMLInputElement)) return;
    const name = SystemMenu.volumeName(event.target.dataset.volume);
    if (!name) return;
    const value = Number(event.target.value);
    SystemMenu.showVolume(event.target, value);
    this.setAudio({
      ...this.audio,
      volumes: { ...this.audio.volumes, [name]: value / 100 },
    });
  };

  private readonly onHelp = (event: MouseEvent): void => {
    if (!(event.target instanceof Element)) return;
    const hovered = event.target.closest<HTMLElement>('[data-help]');
    this.help.textContent = hovered?.dataset.help ?? this.current.help;
  };

  private readonly onHelpLeave = (): void => {
    this.help.textContent = this.current.help;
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
    if (isAskingExit || event.repeat) return;
    if (event.code === 'KeyQ') this.jump('inventory');
    else if (event.code === 'KeyE') this.jump('map');
    else if (event.code === 'ArrowDown') this.go(this.page + 1);
    else if (event.code === 'ArrowUp') this.go(this.page - 1);
  };

  private static showVolume(input: HTMLInputElement, percent: number): void {
    input.value = String(percent);
    input.style.setProperty('--fill', `${String(percent)}%`);
    const output = input.nextElementSibling;
    if (output) output.textContent = `${String(percent)}%`;
  }

  private static tag(button: HTMLElement, text: string): void {
    const tag = button.querySelector('small');
    if (tag) tag.textContent = text;
  }

  private static shortLabel(reach: FoliageChoice): string {
    const label =
      SYSTEM_MENU.foliage.find((option) => option.choice === reach)?.label ??
      '';
    return label.toUpperCase().replace('VERY ', 'V. ');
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
