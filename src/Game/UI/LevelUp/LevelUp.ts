import '../LevelBadge/badgeArt.scss';
import './levelUp.scss';
import { LEVELS } from '../../../Config/journey';
import type {
  LevelGain,
  LevelUpEvents,
  LevelUpKind,
} from '../../../Types/journey';
import EventEmitter from '../../Core/EventEmitter';
import { badgeAt, dressBadge } from '../../Utils/gameProgress';
import { elementFromTemplate, templatePart } from '../../Utils/template';
import template from './levelUp.html?raw';

export default class LevelUp {
  private static readonly STAR_TURN = 2.4; // golden angle, so stars never line up

  private readonly attach: (element: HTMLElement) => void;
  private element: HTMLElement | null;
  private playing: LevelGain | null; // null once the corner badge has it
  private waiting: LevelGain | null; // plays after the current one lands, all in one
  private landAt: number;
  private elapsed: number;

  public readonly events: EventEmitter<LevelUpEvents>;

  public constructor(attach: (element: HTMLElement) => void) {
    this.attach = attach;
    this.element = null;
    this.playing = null;
    this.waiting = null;
    this.landAt = 0;
    this.elapsed = 0;
    this.events = new EventEmitter();
  }

  public get isBusy(): boolean {
    return this.element !== null || this.waiting !== null;
  }

  public add(gain: LevelGain): void {
    this.waiting = { ...gain, from: this.waiting?.from ?? gain.from };
  }

  public update(delta: number, canStart: boolean): void {
    if (!this.element) {
      if (this.waiting && canStart) this.play(this.waiting);
      return;
    }
    this.elapsed += delta;
    if (this.playing && this.elapsed >= this.landAt) {
      this.events.emit('landed', this.playing.to);
      this.playing = null;
    }
    const { flight, land } = LEVELS.up;
    if (this.elapsed >= this.landAt + flight - land) this.clear();
  }

  public destroy(): void {
    this.clear();
    this.events.destroy();
  }

  private play(gain: LevelGain): void {
    const { from, to } = gain;
    const kind = LevelUp.kind(gain);
    const { leave, shards, stars, dust } = LEVELS.up.looks[kind];
    const badge = badgeAt(to);
    const element = elementFromTemplate(template, 'LevelUp');
    const part = (selector: string): HTMLElement =>
      templatePart(element, selector, HTMLElement, 'LevelUp');
    dressBadge(element, badge);
    dressBadge(part('.level-up-old'), badgeAt(from));
    element.classList.add(kind);
    element.style.setProperty('--leave', `${String(leave)}s`);
    element.style.setProperty('--flight', `${String(LEVELS.up.flight)}s`);
    element.style.setProperty('--from', String(from));
    element.style.setProperty('--to', String(to));
    part('.level-badge-number').classList.toggle('long', to > 99);
    part('.level-up-title').textContent = LevelUp.title(gain, badge.name);
    part('.level-up-text').textContent = LevelUp.text(gain, kind);
    part('.level-badge').before(
      ...LevelUp.pieces('dust', dust, LevelUp.dust),
      ...LevelUp.pieces('shard', shards, LevelUp.shard),
    );
    part('.level-up-stage').append(
      ...LevelUp.pieces('star', stars, LevelUp.star),
    );
    this.attach(element);
    this.element = element;
    this.playing = gain;
    this.waiting = null;
    this.elapsed = 0;
    this.landAt = leave + LEVELS.up.land;
  }

  private clear(): void {
    this.element?.remove();
    this.element = null;
  }

  private static kind({ from, to }: LevelGain): LevelUpKind {
    const badge = badgeAt(to);
    if (badge === badgeAt(from)) return 'level';
    return badge.id === 'legendary' ? 'legendary' : 'badge';
  }

  private static title({ from, to }: LevelGain, badge: string): string {
    if (badgeAt(to) !== badgeAt(from)) return `${badge} badge`;
    return to - from > 1 ? `+${String(to - from)} levels` : 'Level up';
  }

  private static text({ to, news }: LevelGain, kind: LevelUpKind): string {
    switch (kind) {
      case 'level':
        return news;
      case 'badge':
        return `Level ${String(to)} reached`;
      case 'legendary':
        return LEVELS.allDone;
    }
  }

  private static pieces(
    name: string,
    count: number,
    style: (index: number, count: number) => Readonly<Record<string, string>>,
  ): HTMLElement[] {
    return [...Array(count).keys()].map((index) => {
      const piece = document.createElement('i');
      piece.className = `level-up-${name}`;
      for (const [property, value] of Object.entries(style(index, count)))
        piece.style.setProperty(property, value);
      return piece;
    });
  }

  private static between(low: number, high: number): number {
    return low + Math.random() * (high - low);
  }

  private static ofSize(share: number): string {
    return `calc(var(--size) * ${share.toFixed(3)})`;
  }

  private static readonly shard = (
    index: number,
    count: number,
  ): Readonly<Record<string, string>> => ({
    '--turn': `${((index * 360) / count + LevelUp.between(0, 16)).toFixed(0)}deg`,
    '--reach': LevelUp.ofSize(-LevelUp.between(0.78, 1.1)),
    '--scale': LevelUp.between(0.7, 1.35).toFixed(2),
    '--wait': `${LevelUp.between(0, 0.09).toFixed(2)}s`,
  });

  private static readonly star = (
    index: number,
  ): Readonly<Record<string, string>> => {
    const turn = index * LevelUp.STAR_TURN + 0.5;
    const reach = LevelUp.between(1.05, 1.45);
    return {
      '--x': LevelUp.ofSize(Math.cos(turn) * reach * 1.15),
      '--y': LevelUp.ofSize(Math.sin(turn) * reach),
      '--scale': LevelUp.between(0.7, 1.45).toFixed(2),
      '--wait': `${(index * 0.12).toFixed(2)}s`,
    };
  };

  private static readonly dust = (
    index: number,
    count: number,
  ): Readonly<Record<string, string>> => ({
    '--x': LevelUp.ofSize(((index + Math.random()) / count - 0.5) * 2.6),
    '--drift': LevelUp.ofSize(LevelUp.between(-0.15, 0.15)),
    '--scale': LevelUp.between(0.7, 1.7).toFixed(2),
    '--wait': `${LevelUp.between(0, 1).toFixed(2)}s`,
  });
}
