import * as THREE from 'three';
import { REMEMBERED_PATH } from '../../../../Config/rememberedPath';
import type { TerminalMode } from '../../../../Types/rememberedPath';
import TerminalScreen from '../TerminalScreen';

export default class MemoryTerminal {
  private readonly screen: TerminalScreen;
  private seconds: number | null; // whole seconds left to memorise
  private tries: number | null; // misses left on the path, null on a fresh one
  private rowsDone: number;
  private rows: number;

  public mode: TerminalMode;

  public constructor(screen: THREE.ShaderMaterial) {
    this.screen = new TerminalScreen(screen, this.redraw);
    this.seconds = null;
    this.tries = null;
    this.rowsDone = 0;
    this.rows = 0;
    this.mode = 'ready';
    this.redraw();
  }

  public get color(): THREE.Color {
    return this.screen.color;
  }

  public setMode(mode: TerminalMode): void {
    if (this.mode === mode) return;
    this.mode = mode;
    this.redraw();
  }

  public setCountdown(seconds: number | null): void {
    if (this.seconds === seconds) return;
    this.seconds = seconds;
    if (this.mode === 'showing') this.redraw();
  }

  public setTries(tries: number | null): void {
    if (this.tries === tries) return;
    this.tries = tries;
    if (this.mode === 'ready' || this.mode === 'failed') this.redraw();
  }

  public setRows(done: number, rows: number): void {
    if (this.rowsDone === done && this.rows === rows) return;
    this.rowsDone = done;
    this.rows = rows;
    if (this.mode === 'walking') this.redraw();
  }

  public destroy(): void {
    this.screen.destroy();
  }

  private readonly redraw = (): void => {
    const screen = this.screen;
    screen.clear();
    const tries = this.tries;
    const triesLine =
      tries === null
        ? 'The path lies hidden in the floor'
        : `${String(tries)} ${tries === 1 ? 'try' : 'tries'} left on this path`;
    switch (this.mode) {
      case 'showing':
        screen.ornament(154, 140);
        if (this.seconds === null) {
          screen.title('THE PATH REVEALS', 236, 36);
          screen.line('Watch the light', 292, 26, 0.8);
        } else {
          screen.title('MEMORISE', 216, 40);
          screen.title(String(this.seconds), 310, 96);
        }
        screen.ornament(340, 110);
        screen.line('The tiles will fade', 384, 22, 0.75);
        break;
      case 'walking':
        screen.ornament(154, 150);
        screen.title('WALK THE PATH', 224, 40);
        screen.line(
          `Row ${String(this.rowsDone)} of ${String(this.rows)}`,
          286,
          34,
          1,
        );
        screen.ornament(318, 110);
        screen.line('Step only on the path', 368, 24, 0.8);
        break;
      case 'failed':
        screen.ornament(154, 150);
        screen.title('WRONG TILE', 224, 46);
        screen.line(
          tries === 0 ? 'The path will shift' : triesLine,
          278,
          26,
          0.8,
        );
        screen.ornament(312, 110);
        screen.line('RECALL THE PATH', 368, 26, 1);
        break;
      case 'solved':
        screen.ornament(166, 130);
        screen.title('TRIAL COMPLETE', 246, 40);
        screen.line('The seal has fallen', 306, 26, 0.8);
        screen.ornament(348, 100);
        break;
      case 'ready':
        screen.ornament(154, 150);
        screen.title('MEMORY', 224, 46);
        screen.line(triesLine, 278, 23, 0.8);
        screen.ornament(312, 110);
        screen.line('RECALL THE PATH', 368, 26, 1);
        break;
    }
    screen.commit(REMEMBERED_PATH.terminal.colors[this.mode]);
  };
}
