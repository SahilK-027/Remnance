import '../LevelBadge/badgeArt.scss';
import './progressPanel.scss';
import { BADGES, COMPLETION } from '../../../Config/journey';
import type {
  BadgeTier,
  CompletionCounts,
  CompletionPart,
  ProgressPanelEvents,
} from '../../../Types/journey';
import EventEmitter from '../../Core/EventEmitter';
import {
  badgeAt,
  completionShare,
  doneShare,
  doneText,
  dressBadge,
  gameLevel,
  nextBadgeText,
} from '../../Utils/gameProgress';
import {
  clonePart,
  elementFromTemplate,
  templatePart,
} from '../../Utils/template';
import template from './progressPanel.html?raw';

export default class ProgressPanel {
  private readonly element: HTMLElement;
  private readonly head: HTMLElement;
  private readonly badges: HTMLElement;
  private readonly parts: HTMLElement;
  private readonly closeButton: HTMLElement;
  private open: boolean;

  public readonly events: EventEmitter<ProgressPanelEvents>;

  public constructor(attach: (element: HTMLElement) => void) {
    this.element = elementFromTemplate(template, 'ProgressPanel');
    this.head = this.part('.progress-panel-head');
    this.badges = this.part('.progress-panel-badges');
    this.parts = this.part('.progress-panel-parts');
    this.closeButton = this.part('.progress-panel-close');
    this.open = false;
    this.events = new EventEmitter();
    this.setListeners();
    attach(this.element);
  }

  public get isOpen(): boolean {
    return this.open;
  }

  public show(counts: CompletionCounts): void {
    if (this.open) return;
    this.open = true;
    this.render(counts);
    this.element.scrollTop = 0;
    this.element.classList.add('open');
    this.events.emit('opened');
  }

  public refresh(counts: CompletionCounts): void {
    if (this.open) this.render(counts);
  }

  public close(): boolean {
    if (!this.open) return false;
    this.open = false;
    this.closeButton.blur();
    this.element.classList.remove('open');
    this.events.emit('closed');
    return true;
  }

  public destroy(): void {
    this.closeButton.removeEventListener('click', this.onClose);
    document.removeEventListener('pointerdown', this.onOutside);
    this.events.destroy();
    this.element.remove();
  }

  private setListeners(): void {
    this.closeButton.addEventListener('click', this.onClose);
    document.addEventListener('pointerdown', this.onOutside);
  }

  private part(
    selector: string,
    root: HTMLElement = this.element,
  ): HTMLElement {
    return templatePart(root, selector, HTMLElement, 'ProgressPanel');
  }

  private render(counts: CompletionCounts): void {
    const level = gameLevel(counts);
    const number = this.part('.level-badge-number');
    dressBadge(this.head, badgeAt(level));
    number.textContent = String(level);
    number.classList.toggle('long', level > 99);
    this.part('h2').textContent = `Level ${String(level)}`;
    this.part('p').textContent =
      level < 100
        ? `${String(level)}% of the game complete. ${nextBadgeText(level)}`
        : nextBadgeText(level);
    this.part('.progress-panel-total').textContent = `${String(level)}%`;
    this.badges.replaceChildren(
      ...BADGES.map((badge) => this.badgeStep(badge, level)),
    );
    this.parts.replaceChildren(
      ...COMPLETION.map((part) => this.partRow(part, counts)),
    );
  }

  private badgeStep(badge: BadgeTier, level: number): HTMLElement {
    const { from, to, name } = badge;
    const step = clonePart(this.element, 'badge', 'ProgressPanel');
    const start = Math.max(0, from - 1);
    const share = Math.min(1, Math.max(0, (level - start) / (to - start)));
    dressBadge(step, badge);
    step.classList.toggle('ahead', level < from);
    step.classList.toggle('now', level >= from && level <= to);
    step.style.setProperty('--progress', `${(share * 100).toFixed(1)}%`);
    this.part('b', step).textContent = name;
    this.part('small', step).textContent =
      from === to ? String(from) : `${String(from)}–${String(to)}`;
    return step;
  }

  private partRow(
    { id, label }: CompletionPart,
    counts: CompletionCounts,
  ): HTMLElement {
    const row = clonePart(this.element, 'part', 'ProgressPanel');
    const share = doneShare(counts, id);
    const { earned, worth } = completionShare(counts, id);
    row.classList.toggle('done', share >= 1);
    row.style.setProperty('--progress', `${(share * 100).toFixed(1)}%`);
    this.part('b', row).textContent = label;
    this.part('em', row).textContent = doneText(counts, id);
    this.part('small', row).textContent =
      `${ProgressPanel.short(earned)} of ${ProgressPanel.short(worth)}%`;
    return row;
  }

  private static short(value: number): string {
    return value.toFixed(1).replace('.0', '');
  }

  private readonly onClose = (): void => {
    this.close();
  };

  private readonly onOutside = (event: PointerEvent): void => {
    if (!(event.target instanceof Element)) return;
    if (event.target.closest('.progress-panel, .level-corner')) return;
    this.close();
  };
}
