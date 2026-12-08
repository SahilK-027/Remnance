import { HUD_MOTION } from '../../../Config/hud';

export default class HudStack {
  private static readonly EASE = 'cubic-bezier(0.2, 0.9, 0.3, 1)';

  private readonly element: HTMLElement;
  private readonly wanted: Map<HTMLElement, boolean>;
  private readonly reducedMotion: MediaQueryList;
  private isMoving: boolean;

  public constructor(element: HTMLElement) {
    this.element = element;
    this.wanted = new Map();
    this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    this.isMoving = false;
  }

  public add(item: HTMLElement): void {
    item.hidden = true;
    this.wanted.set(item, false);
    this.element.append(item);
  }

  public isVisible(item: HTMLElement): boolean {
    return this.wanted.get(item) === true;
  }

  public setVisible(item: HTMLElement, visible: boolean): void {
    if (this.wanted.get(item) === visible) return;
    this.wanted.set(item, visible);
    if (!this.isMoving) this.settle().catch(console.error);
  }

  public destroy(): void {
    for (const item of this.wanted.keys()) {
      for (const animation of item.getAnimations()) animation.cancel();
    }
    this.wanted.clear();
    this.element.replaceChildren();
  }

  private async settle(): Promise<void> {
    this.isMoving = true;
    for (;;) {
      const leaving = this.itemsTo(false);
      const entering = this.itemsTo(true);
      if (leaving.length === 0 && entering.length === 0) break;
      await Promise.all(leaving.map((item) => this.fadeOut(item)));
      const before = this.shownRects();
      for (const item of leaving) {
        if (this.wanted.get(item) === false) item.hidden = true;
        HudStack.stop(item);
      }
      const returning = leaving.filter((item) => this.wanted.get(item));
      const arriving = [...this.itemsTo(true), ...returning];
      for (const item of arriving) {
        item.hidden = false;
        item.style.opacity = '0';
      }
      await this.slide(before);
      await Promise.all(arriving.map((item) => this.fadeIn(item)));
    }
    this.isMoving = false;
  }

  private itemsTo(visible: boolean): HTMLElement[] {
    const items: HTMLElement[] = [];
    for (const [item, wanted] of this.wanted) {
      if (wanted === visible && item.hidden === visible) items.push(item);
    }
    return items;
  }

  private shownRects(): Map<HTMLElement, DOMRect> {
    const rects = new Map<HTMLElement, DOMRect>();
    for (const [item, wanted] of this.wanted) {
      if (wanted && !item.hidden) rects.set(item, item.getBoundingClientRect());
    }
    return rects;
  }

  private async slide(before: Map<HTMLElement, DOMRect>): Promise<void> {
    const moves: Promise<Animation>[] = [];
    for (const [item, first] of before) {
      const last = item.getBoundingClientRect();
      const x = first.left - last.left;
      const y = first.top - last.top;
      if (x === 0 && y === 0) continue;
      moves.push(
        item.animate(
          [{ transform: `translate(${String(x)}px, ${String(y)}px)` }, {}],
          { duration: this.ms(HUD_MOTION.reflow), easing: HudStack.EASE },
        ).finished,
      );
    }
    await Promise.all(moves);
  }

  private async fadeIn(item: HTMLElement): Promise<void> {
    const motion = item.animate(
      [
        { opacity: 0, transform: `translateY(${String(HUD_MOTION.rise)}px)` },
        { opacity: 1, transform: 'none' },
      ],
      { duration: this.ms(HUD_MOTION.enter), easing: HudStack.EASE },
    );
    item.style.opacity = '';
    await motion.finished;
  }

  private async fadeOut(item: HTMLElement): Promise<void> {
    await item.animate([{}, { opacity: 0 }], {
      duration: this.ms(HUD_MOTION.exit),
      fill: 'forwards',
    }).finished;
  }

  private ms(seconds: number): number {
    return this.reducedMotion.matches ? 0 : seconds * 1000;
  }

  private static stop(item: HTMLElement): void {
    for (const animation of item.getAnimations({ subtree: false })) {
      animation.cancel();
    }
  }
}
