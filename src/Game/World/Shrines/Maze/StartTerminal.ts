import type * as THREE from 'three';
import { MAZE } from '../../../../Config/maze';
import type { MazePhase } from '../../../../Types/maze';
import TerminalScreen from '../TerminalScreen';

export default class StartTerminal {
  private readonly screen: TerminalScreen;
  private phase: MazePhase;

  public constructor(screen: THREE.ShaderMaterial) {
    this.phase = 'ready';
    this.screen = new TerminalScreen(screen, this.redraw);
    this.redraw();
  }

  public show(phase: MazePhase): void {
    if (this.phase === phase) return;
    this.phase = phase;
    this.redraw();
  }

  public destroy(): void {
    this.screen.destroy();
  }

  private readonly redraw = (): void => {
    const { ready, solved } = MAZE.terminal.colors;
    this.screen.clear();
    switch (this.phase) {
      case 'ready':
        this.write('MAZE TRIAL', 'A new maze each time', 'SHOW THE MAP');
        break;
      case 'changing':
        this.write('MAZE TRIAL', 'The maze is changing', 'WAIT');
        break;
      case 'open':
        this.write('MAZE TRIAL', 'Find the centre', 'NEW MAZE');
        break;
      case 'solved':
        this.screen.ornament(166, 130);
        this.screen.title('TRIAL COMPLETE', 246, 40);
        this.screen.line('The bridge is open', 306, 26, 0.8);
        this.screen.ornament(348, 100);
        break;
    }
    this.screen.commit(this.phase === 'solved' ? solved : ready);
  };

  private write(title: string, state: string, action: string): void {
    const { screen } = this;
    screen.ornament(154, 150);
    screen.title(title, 224, 42);
    screen.line(state, 278, 23, 0.8);
    screen.ornament(312, 110);
    screen.line(action, 368, 26, 1);
  }
}
