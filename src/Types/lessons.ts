import type { Action } from './input';

export type LessonId =
  | 'firstSteps'
  | 'bow'
  | 'arrows'
  | 'glide'
  | 'tame'
  | 'kiro'
  | 'heal'
  | 'riding'
  | 'callHorse';

export type LessonSignal =
  | 'moved'
  | 'jumped'
  | 'sprinted'
  | 'bowDrawn'
  | 'aimed'
  | 'shot'
  | 'glided'
  | 'kiroSent'
  | 'arrowSwitched'
  | 'wolfDecided'
  | 'inventoryOpened'
  | 'horseMoved'
  | 'horseGalloped'
  | 'horseTrick'
  | 'horseLeft'
  | 'horseCalled';

export type LessonIcon =
  | 'walk'
  | 'bow'
  | 'arrows'
  | 'glide'
  | 'paw'
  | 'heart'
  | 'horse';

export type LessonKey = Action | 'mouse';

export interface LessonStep {
  readonly text: string;
  readonly keys: readonly LessonKey[];
  readonly doneOn: LessonSignal;
}

export interface Lesson {
  readonly title: string;
  readonly icon: LessonIcon;
  readonly steps: readonly LessonStep[];
  readonly isLive: boolean; // may show while Inyo is off foot (mid-glide)
}

export interface LessonsConfig {
  readonly lessons: Readonly<Record<LessonId, Lesson>>;
  readonly okTime: number; // s a finished step shows gold before the next
  readonly gap: number; // s between one lesson ending and the next showing
  readonly waitLimit: number; // s an offered lesson waits for a calm moment before it is dropped
  readonly firstStepsDelay: number; // s after a fresh start before the first lesson
  readonly tameDistance: number; // m from the downed wolf the taming lesson is offered
  readonly relearnAfter: number; // days away before every lesson shows again
}

export interface LessonView {
  readonly id: LessonId;
  readonly title: string;
  readonly icon: LessonIcon;
  readonly stepCount: number;
  readonly doneCount: number;
  readonly text: string;
  readonly keys: readonly string[]; // labels, `W`, `Space`, `Mouse`
  readonly isOk: boolean; // the step just finished, shown gold
}

export interface LessonGate {
  readonly isCalm: boolean; // no fight, bat attack, Kiro question, card, travel or shrine
  readonly isOnFoot: boolean; // grounded, not gliding, paddling, swimming or downed
}

export interface LessonsSave {
  readonly seen: readonly LessonId[];
  readonly isWolfWarned: boolean; // the first-wolf scent toast has shown
  readonly lastPlayed: number | null; // ms epoch of the last save, null before the first
}

export interface LessonsEvents {
  changed: LessonView | null;
}
