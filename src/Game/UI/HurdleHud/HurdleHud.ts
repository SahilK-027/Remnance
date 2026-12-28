import { FIELD_NOTICES } from '../../../Config/hud';
import type { HurdleTrialEvents } from '../../../Types/hurdleTrial';
import type Input from '../../Core/Input';
import type HurdleTrial from '../../Systems/HurdleTrial/HurdleTrial';
import type HudStack from '../Hud/HudStack';
import type Notices from '../Notices/Notices';
import RaceTimer from '../RaceTimer/RaceTimer';
import TrialCount from '../TrialCount/TrialCount';
import TrialCountdown from '../TrialCountdown/TrialCountdown';
import TrialResult from '../TrialResult/TrialResult';

export default class HurdleHud {
  private readonly timer: RaceTimer;
  private readonly count: TrialCount;
  private readonly result: TrialResult;
  private readonly countdown: TrialCountdown;

  public constructor(stack: HudStack) {
    this.timer = new RaceTimer(stack);
    this.count = new TrialCount(stack, 'trial-hurdle');
    this.result = new TrialResult();
    this.countdown = new TrialCountdown();
  }

  public link(trial: HurdleTrial, notices: Notices): void {
    const { count, countdown, result } = this;
    trial.events.on('counted', (left) => {
      countdown.show(String(left));
    });
    trial.events.on('cancelled', () => {
      countdown.hide();
    });
    trial.events.on('started', () => {
      countdown.show(FIELD_NOTICES.hurdlesGo);
    });
    trial.events.on('cleared', (tally) => {
      count.show(tally);
    });
    trial.events.on('completed', (done) => {
      this.showWin(done, trial.best);
    });
    trial.events.on('failed', (lost) => {
      count.show(null);
      if (trial.isOver) this.showLoss(lost, trial.best);
      else
        notices.showToast({
          text: FIELD_NOTICES.hurdlesFailed[lost.reason],
          icon: 'trial-hurdle',
        });
    });
    trial.events.on('closed', () => {
      result.hide();
    });
    trial.events.on('returned', () => {
      count.show(null);
    });
    result.events.on('chosen', (choice) => {
      if (choice === 'retry') trial.retry();
      else trial.leave();
    });
  }

  public answer(trial: HurdleTrial, input: Input): void {
    if (!trial.canAnswer) return;
    if (input.wasPressed('interact')) this.result.choose('primary');
    else if (input.wasPressed('ride')) this.result.choose('secondary');
    else if (input.wasPressed('menu')) trial.leave();
  }

  public update(trial: HurdleTrial): void {
    this.timer.show(trial.timer);
  }

  public destroy(): void {
    this.count.destroy();
    this.timer.destroy();
    this.result.destroy();
    this.countdown.destroy();
  }

  private showWin(
    { taken, total, time, isFirst, isRecord }: HurdleTrialEvents['completed'],
    best: number | null,
  ): void {
    const again = isRecord
      ? FIELD_NOTICES.hurdlesRecord
      : FIELD_NOTICES.hurdlesDoneAgain;
    this.count.show(null);
    this.result.show({
      isWon: true,
      kicker: FIELD_NOTICES.hurdlesTitle,
      reason: isFirst ? FIELD_NOTICES.hurdlesDone : again,
      taken,
      total,
      time,
      best,
    });
  }

  private showLoss(
    { taken, total, time, reason }: HurdleTrialEvents['failed'],
    best: number | null,
  ): void {
    this.result.show({
      isWon: false,
      kicker: FIELD_NOTICES.hurdlesTitle,
      reason: FIELD_NOTICES.hurdlesFailed[reason],
      taken,
      total,
      time,
      best,
    });
  }
}
