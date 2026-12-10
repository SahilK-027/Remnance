import Game from './Game/Game';
import { consoleBanner } from './Game/Utils/gameConsole';

consoleBanner();

const canvas = document.getElementById(
  'game-canvas',
) as HTMLCanvasElement | null;

if (!canvas) {
  throw new Error('Missing #game-canvas element');
}

new Game(canvas);
