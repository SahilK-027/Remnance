import { inject } from '@vercel/analytics';
import { injectSpeedInsights } from '@vercel/speed-insights';
import Analytics from './Game/Analytics/Analytics';
import { isGatedDevice, showMobileGate } from './Game/UI/MobileGate/MobileGate';
import { consoleBanner } from './Game/Utils/gameConsole';

consoleBanner();
document.addEventListener('dragstart', (e) => {
  e.preventDefault();
});
inject();
injectSpeedInsights();
const analytics = new Analytics();
analytics.start().catch(console.error);

const canvas = document.getElementById(
  'game-canvas',
) as HTMLCanvasElement | null;

if (!canvas) {
  throw new Error('Missing #game-canvas element');
}

if (isGatedDevice()) {
  canvas.remove();
  showMobileGate();
  analytics.track('mobile_gate', {
    screen: `${String(screen.width)}x${String(screen.height)}`,
  });
} else {
  import('./Game/Game')
    .then(({ default: Game }) => new Game(canvas, analytics))
    .catch(console.error);
}
