import type { Action } from './input';

export type LessonId =
  | 'firstSteps'
  | 'stick'
  | 'bow'
  | 'arrows'
  | 'glide'
  | 'tame'
  | 'kiro'
  | 'shio'
  | 'heal'
  | 'riding'
  | 'ridingKuma'
  | 'callHorse'
  | 'map'
  | 'scope'
  | 'photo'
  | 'toolWheel'
  | 'weapon'
  | 'spin';

export type LessonSignal =
  | 'moved'
  | 'jumped'
  | 'sprinted'
  | 'stickPicked'
  | 'bowDrawn'
  | 'aimed'
  | 'shot'
  | 'glided'
  | 'kiroSent'
  | 'shioSent'
  | 'arrowSwitched'
  | 'wolfDecided'
  | 'inventoryOpened'
  | 'horseMoved'
  | 'horseGalloped'
  | 'horseTrick'
  | 'horseLeft'
  | 'horseCalled'
  | 'kumaMoved'
  | 'kumaRan'
  | 'kumaAttacked'
  | 'kumaLeft'
  | 'mapOpened'
  | 'scopeOpened'
  | 'photoOpened'
  | 'wheelOpened'
  | 'weaponDrawn'
  | 'weaponSwung'
  | 'comboDone'
  | 'putAway'
  | 'spun';

export type LessonHold = Extract<
  LessonSignal,
  'bowDrawn' | 'aimed' | 'weaponDrawn'
>;

export type LessonIcon =
  | 'walk'
  | 'bow'
  | 'arrows'
  | 'glide'
  | 'paw'
  | 'heart'
  | 'horse'
  | 'map'
  | 'scope'
  | 'camera'
  | 'wheel'
  | 'sword';

export type LessonKey = Action | 'mouse';

export interface LessonStep {
  readonly text: string;
  readonly keys: readonly LessonKey[];
  readonly doneOn: LessonSignal;
  readonly needs?: LessonHold; // must still hold for this step to work
}

export interface Lesson {
  readonly title: string;
  readonly icon: LessonIcon;
  readonly steps: readonly LessonStep[];
  readonly isLive: boolean;
}

export interface LessonsConfig {
  readonly lessons: Readonly<Record<LessonId, Lesson>>;
  readonly okTime: number;
  readonly gap: number;
  readonly quiet: Readonly<Partial<Record<LessonId, number>>>;
  readonly waitLimit: number;
  readonly firstStepsDelay: number;
  readonly tameDistance: number;
  readonly relearnAfter: number;
}

export interface LessonView {
  readonly id: LessonId;
  readonly title: string;
  readonly icon: LessonIcon;
  readonly stepCount: number;
  readonly doneCount: number;
  readonly text: string;
  readonly keys: readonly string[]; // labels, `W`, `Space`, `Mouse`
  readonly isOk: boolean;
  readonly canSkip: boolean; // false while Esc lowers the bow or puts the weapon away
}

export interface LessonGate {
  readonly isCalm: boolean; // no fight, bat attack, Kiro question, card, travel or shrine
  readonly isOnFoot: boolean;
  readonly holds: Readonly<Record<LessonHold, boolean>>;
}

export interface LessonsSave {
  readonly seen: readonly LessonId[];
  readonly isWolfWarned: boolean;
  readonly isKumaTipped: boolean; // told once that he can fight wolves
  readonly lastPlayed: number | null; // ms epoch of the last save, null before the first
}

export interface LessonsEvents {
  changed: LessonView | null;
}
