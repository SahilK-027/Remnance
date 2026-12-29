import { KEY_BINDINGS } from '../../../Config/input';
import { LESSONS } from '../../../Config/lessons';
import type {
  Lesson,
  LessonGate,
  LessonId,
  LessonKey,
  LessonSignal,
  LessonStep,
  LessonsEvents,
  LessonsSave,
  LessonView,
} from '../../../Types/lessons';
import EventEmitter from '../../Core/EventEmitter';
import { keyLabel } from '../../Utils/keyLabel';

interface Offer {
  readonly id: LessonId;
  wait: number;
}

interface Showing {
  readonly id: LessonId;
  step: number;
  reached: number; // the furthest step, taken up again once she is back where it works
  okTime: number; // time since the current step finished, -1 while open
}

export default class Lessons {
  private static readonly MOUSE_LABEL = 'Mouse';
  private static readonly DAY = 86_400_000; // ms

  private readonly seen: Set<LessonId>;
  private readonly offers: Offer[];
  private showing: Showing | null;
  private isShown: boolean;
  private gapTime: number;
  private wolfWarned: boolean;
  private kumaTipped: boolean;

  public readonly events: EventEmitter<LessonsEvents>;
  public readonly isEnabled: boolean;

  public constructor(save: LessonsSave | undefined, isEnabled: boolean) {
    this.seen = new Set(save?.seen ?? []);
    this.forgetAfterBreak(save?.lastPlayed ?? null);
    this.wolfWarned = save?.isWolfWarned ?? false;
    this.kumaTipped = save?.isKumaTipped ?? false;
    this.offers = [];
    this.showing = null;
    this.isShown = false;
    this.gapTime = LESSONS.gap;
    this.events = new EventEmitter();
    this.isEnabled = isEnabled;
  }

  public get saveState(): LessonsSave {
    return {
      seen: [...this.seen],
      isWolfWarned: this.wolfWarned,
      isKumaTipped: this.kumaTipped,
      lastPlayed: Date.now(),
    };
  }

  public get isOnScreen(): boolean {
    return this.showing !== null && this.isShown;
  }

  public get activeId(): LessonId | null {
    return this.showing?.id ?? null;
  }

  public get isTeachingPutAway(): boolean {
    const showing = this.showing;
    if (!showing || !this.isShown || showing.okTime >= 0) return false;
    const step = LESSONS.lessons[showing.id].steps[showing.step];
    return !!step && Lessons.isPutAway(step);
  }

  public get isWolfWarned(): boolean {
    return this.wolfWarned;
  }

  public get isKumaTipped(): boolean {
    return this.kumaTipped;
  }

  public markWolfWarned(): void {
    this.wolfWarned = true;
  }

  public markKumaTipped(): void {
    this.kumaTipped = true;
  }

  public hasSeen(id: LessonId): boolean {
    return this.seen.has(id);
  }

  public offer(id: LessonId, delay = 0): void {
    if (!this.isEnabled || this.seen.has(id)) return;
    if (this.showing?.id === id) return;
    if (this.offers.some((offer) => offer.id === id)) return;
    this.offers.push({ id, wait: -delay });
  }

  public preempt(id: LessonId): void {
    if (!this.isEnabled || this.seen.has(id)) return;
    const showing = this.showing;
    if (showing?.id === id) return;
    if (showing) this.offers.unshift({ id: showing.id, wait: 0 });
    const queued = this.offers.findIndex((offer) => offer.id === id);
    if (queued >= 0) this.offers.splice(queued, 1);
    this.begin(id);
  }

  public withdraw(id: LessonId): void {
    const queued = this.offers.findIndex((offer) => offer.id === id);
    if (queued >= 0) this.offers.splice(queued, 1);
    if (this.showing?.id !== id || this.showing.okTime >= 0) return;
    this.showing = null;
    this.isShown = false;
    this.gapTime = 0;
    this.events.emit('changed', null);
  }

  public dismiss(id: LessonId): void {
    this.seen.add(id);
    this.withdraw(id);
  }

  public show(id: LessonId): void {
    this.end(false);
    this.begin(id);
  }

  public reset(): void {
    this.end(false);
    this.seen.clear();
    this.wolfWarned = false;
    this.kumaTipped = false;
    this.offers.length = 0;
  }

  public signal(signal: LessonSignal): void {
    const showing = this.showing;
    if (showing && this.isShown) {
      const { steps } = LESSONS.lessons[showing.id];
      if (showing.okTime >= 0) {
        const next = Lessons.stepAfter(showing);
        if (steps[next]?.doneOn === signal) showing.reached = next + 1;
      } else if (steps[showing.step]?.doneOn === signal) {
        showing.okTime = 0;
        this.emitView();
      }
    }
    this.learn(signal);
  }

  public skip(): boolean {
    const { showing } = this;
    if (!showing || !this.isShown) return false;
    const step = LESSONS.lessons[showing.id].steps[showing.step];
    if (step && !Lessons.canSkip(step)) return false;
    this.end(true);
    return true;
  }

  public update(delta: number, gate: LessonGate): void {
    if (!this.isEnabled) {
      this.end(false);
      this.offers.length = 0;
      return;
    }
    this.ageOffers(delta, gate.isCalm);
    const showing = this.showing;
    if (!showing) {
      this.gapTime += delta;
      if (this.gapTime >= LESSONS.gap && gate.isCalm) this.startNext(gate);
      return;
    }
    if (
      !gate.isCalm ||
      !(gate.isOnFoot || LESSONS.lessons[showing.id].isLive)
    ) {
      this.hide();
      return;
    }
    if (!this.isShown) {
      this.isShown = true;
      this.emitView();
    }
    this.advance(showing, delta);
    this.stepBack(showing, gate);
  }

  public destroy(): void {
    this.events.destroy();
  }

  private ageOffers(delta: number, isCalm: boolean): void {
    for (const offer of this.offers) {
      if (offer.wait < 0 || !isCalm) offer.wait += delta;
    }
    const kept = this.offers.filter((offer) => offer.wait < LESSONS.waitLimit);
    this.offers.splice(0, this.offers.length, ...kept);
  }

  private startNext(gate: LessonGate): void {
    const index = this.offers.findIndex(
      (offer) =>
        offer.wait >= 0 &&
        this.gapTime >= (LESSONS.quiet[offer.id] ?? LESSONS.gap) &&
        (gate.isOnFoot || LESSONS.lessons[offer.id].isLive),
    );
    const offer = this.offers[index];
    if (!offer) return;
    this.offers.splice(index, 1);
    this.begin(offer.id);
  }

  private advance(showing: Showing, delta: number): void {
    const lesson = LESSONS.lessons[showing.id];
    if (showing.okTime >= 0) {
      showing.okTime += delta;
      if (showing.okTime < LESSONS.okTime) return;
      showing.step = Lessons.stepAfter(showing);
      showing.reached = showing.step;
      showing.okTime = -1;
      if (showing.step >= lesson.steps.length) {
        this.end(true);
        return;
      }
      this.emitView();
    }
  }

  private stepBack(showing: Showing, { holds }: LessonGate): void {
    if (this.showing !== showing || showing.okTime >= 0) return;
    const { steps } = LESSONS.lessons[showing.id];
    let index = showing.step;
    let step = steps[index];
    while (step?.needs && !holds[step.needs]) {
      if (Lessons.isPutAway(step)) {
        this.end(true);
        return;
      }
      const { needs } = step;
      index = steps.findIndex(({ doneOn }) => doneOn === needs);
      step = steps[index];
    }
    if (!step || index === showing.step) return;
    showing.step = index;
    this.emitView();
  }

  private begin(id: LessonId): void {
    this.showing = { id, step: 0, reached: 0, okTime: -1 };
    this.isShown = true;
    this.emitView();
  }

  private hide(): void {
    if (!this.isShown) return;
    this.isShown = false;
    this.events.emit('changed', null);
  }

  private learn(signal: LessonSignal): void {
    for (const id of Object.keys(LESSONS.lessons) as LessonId[]) {
      if (this.seen.has(id)) continue;
      const skills = LESSONS.lessons[id].steps.filter(
        (step) => !Lessons.isPutAway(step),
      );
      if (skills.at(-1)?.doneOn !== signal) continue;
      if (this.showing?.id === id) {
        if (!this.isShown) this.end(true);
        continue;
      }
      if (id === 'firstSteps') continue;
      this.seen.add(id);
      this.withdraw(id);
    }
  }

  private forgetAfterBreak(lastPlayed: number | null): void {
    if (lastPlayed === null) return;
    const away = (Date.now() - lastPlayed) / Lessons.DAY;
    if (away < LESSONS.relearnAfter) return;
    this.seen.clear();
  }

  private end(isDone: boolean): void {
    if (!this.showing) return;
    if (isDone) this.seen.add(this.showing.id);
    this.showing = null;
    this.isShown = false;
    this.gapTime = 0;
    this.events.emit('changed', null);
  }

  private emitView(): void {
    const showing = this.showing;
    if (!showing) return;
    const lesson = LESSONS.lessons[showing.id];
    const step = lesson.steps[showing.step];
    if (step) this.events.emit('changed', Lessons.view(showing, lesson, step));
  }

  private static view(
    showing: Showing,
    lesson: Lesson,
    step: LessonStep,
  ): LessonView {
    const isOk = showing.okTime >= 0;
    return {
      id: showing.id,
      title: lesson.title,
      icon: lesson.icon,
      stepCount: lesson.steps.length,
      doneCount: showing.step + (isOk ? 1 : 0),
      text: step.text,
      keys: step.keys.map((key) => Lessons.label(key)),
      isOk,
      canSkip: Lessons.canSkip(step),
    };
  }

  private static stepAfter({ step, reached }: Showing): number {
    return Math.max(step + 1, reached);
  }

  private static canSkip(step: LessonStep): boolean {
    const isEscapeTaken =
      step.needs === 'aimed' || step.needs === 'weaponDrawn';
    return !isEscapeTaken && !Lessons.isPutAway(step);
  }

  private static isPutAway(step: LessonStep): boolean {
    return step.doneOn === 'putAway';
  }

  private static label(key: LessonKey): string {
    if (key === 'mouse') return Lessons.MOUSE_LABEL;
    return keyLabel(KEY_BINDINGS[key][0]);
  }
}
