export type ConsoleLevel = 'info' | 'good' | 'warn' | 'bad';

export interface ConsoleSetup {
  readonly quality: string;
  readonly isAuto: boolean;
  readonly gpu: string;
  readonly pixelRatio: number;
}

export type ConsoleLine = string | readonly [string, string]; // text, or a label and its value

export interface ConsoleSection {
  readonly title: string;
  readonly lines: readonly ConsoleLine[];
}
