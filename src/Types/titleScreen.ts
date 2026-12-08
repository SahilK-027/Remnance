import type { Season } from './seasons';

export type TitleChoice = 'continue' | 'newGame' | 'credits';

export type TitleMode = 'menu' | 'confirm' | 'credits';

export interface TitleNotePart {
  readonly text: string;
  readonly isBold?: boolean;
}

export type TitleNote = readonly TitleNotePart[];

export interface TitleItem {
  readonly id: TitleChoice;
  readonly label: string;
  readonly note: TitleNote;
}

export interface TitleView {
  readonly hasSave: boolean;
  readonly note: TitleNote; // the Continue line, what the save holds
}

export interface TitleConfig {
  readonly version: string;
  readonly place: string;
  readonly seasonNames: Readonly<Record<Season, string>>;
  readonly beginNote: TitleNote;
  readonly newGameNote: TitleNote;
  readonly creditsNote: TitleNote;
}

export interface TitleEvents {
  continue: undefined;
  newGame: undefined;
}
