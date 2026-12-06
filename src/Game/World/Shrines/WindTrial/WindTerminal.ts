import type * as THREE from 'three';
import { WIND_TRIAL } from '../../../../Config/windTrial';
import type { WindTrialState } from '../../../../Types/windTrial';
import TerminalScreen from '../TerminalScreen';

export default class WindTerminal {
  private readonly screen: TerminalScreen;
  private state: WindTrialState;
  private round: number; // 1-based
  private score: number;
  private arrows: number; // left in the attempt

  public constructor(screen: THREE.ShaderMaterial) {
    this.screen = new TerminalScreen(screen, this.redraw);
    this.state = 'ready';
    this.round = 1;
    this.score = 0;
    this.arrows = 0;
    this.redraw();
  }

  public get color(): THREE.Color {
    return this.screen.color;
  }

  public show(
    state: WindTrialState,
    round: number,
    score: number,
    arrows: number,
  ): void {
    if (
      this.state === state &&
      this.round === round &&
      this.score === score &&
      this.arrows === arrows
    )
      return;
    this.state = state;
    this.round = round;
    this.score = score;
    this.arrows = arrows;
    this.redraw();
  }

  public destroy(): void {
    this.screen.destroy();
  }

  private readonly redraw = (): void => {
    const screen = this.screen;
    const rounds = WIND_TRIAL.arrows.length;
    const pass = WIND_TRIAL.passScore;
    screen.clear();
    switch (this.state) {
      case 'ready':
        screen.ornament(154, 150);
        screen.title('READ THE WIND', 224, 42);
        screen.line(`Score ${String(pass)} with ten arrows`, 278, 23, 0.8);
        screen.ornament(312, 110);
        screen.line('BEGIN THE TRIAL', 368, 26, 1);
        break;
      case 'running':
      case 'shift':
        screen.ornament(154, 150);
        screen.title(
          `ROUND ${String(this.round)} OF ${String(rounds)}`,
          224,
          40,
        );
        screen.line(`${String(this.score)} of ${String(pass)}`, 286, 34, 1);
        screen.ornament(318, 110);
        screen.line(
          `${String(this.arrows)} ${this.arrows === 1 ? 'arrow' : 'arrows'} left`,
          368,
          24,
          0.8,
        );
        break;
      case 'failed':
        screen.ornament(154, 150);
        screen.title('OUT OF ARROWS', 224, 42);
        screen.line(`${String(this.score)} of ${String(pass)}`, 278, 26, 0.8);
        screen.ornament(312, 110);
        screen.line('TRY AGAIN', 368, 26, 1);
        break;
      case 'passed':
        screen.ornament(166, 130);
        screen.title('TRIAL COMPLETE', 246, 40);
        screen.line('The bridge comes down', 306, 26, 0.8);
        screen.ornament(348, 100);
        break;
    }
    screen.commit(WIND_TRIAL.terminal.colors[this.state]);
  };
}
