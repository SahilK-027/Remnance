export type ConsoleLevel = 'info' | 'good' | 'warn' | 'bad';

export interface ConsoleSetup {
  readonly quality: string;
  readonly isAuto: boolean;
  readonly gpu: string;
  readonly pixelRatio: number;
}
