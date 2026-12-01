import type { ShowerTimingConfig } from '../../../Types/weather';
import { rollRange } from '../../Utils/random';
import { stepToward } from '../../Utils/smoothing';

export default abstract class Shower {
  private readonly timing: ShowerTimingConfig;
  private currentCount: number; // fractional, ramps toward targetCount

  public active: boolean; // season allows showers
  public falling: boolean;
  public untilNext: number; // game h
  public duration: number; // game h
  public elapsed: number; // game h
  public targetCount: number;
  public count: number;
  public visible: boolean;

  protected constructor(timing: ShowerTimingConfig) {
    this.timing = timing;
    this.currentCount = 0;
    this.active = false;
    this.falling = false;
    this.untilNext = 0;
    this.duration = 0;
    this.elapsed = 0;
    this.targetCount = 0;
    this.count = 0;
    this.visible = false;
  }

  public abstract get maxCount(): number;

  public get intensity(): number {
    return this.count / this.maxCount;
  }

  public enable(): void {
    this.active = true;
    this.untilNext = rollRange(this.timing.wait);
  }

  public disable(): void {
    this.active = false;
    this.falling = false;
    this.targetCount = 0;
  }

  public start(): void {
    this.falling = true;
    this.elapsed = 0;
    this.duration = rollRange(this.timing.duration);
    this.targetCount = this.peakFor(this.duration);
    this.setVisible(true);
  }

  public stop(): void {
    this.falling = false;
    this.elapsed = 0;
    this.targetCount = 0;
    this.untilNext = rollRange(this.timing.wait);
  }

  public updateTiming(deltaHours: number): void {
    if (!this.active) return;
    if (!this.falling) {
      this.untilNext -= deltaHours;
      if (this.untilNext <= 0) this.start();
      return;
    }
    this.elapsed += deltaHours;
    if (this.elapsed >= this.duration) this.stop();
  }

  protected updateCount(delta: number): void {
    if (this.currentCount === this.targetCount) return;
    this.currentCount = stepToward(
      this.currentCount,
      this.targetCount,
      this.timing.transitionSpeed * delta,
    );
    this.count = Math.floor(this.currentCount);
    this.onCountChanged();
    if (this.count === 0 && this.targetCount === 0) this.setVisible(false);
  }

  protected abstract peakFor(duration: number): number;

  protected abstract onCountChanged(): void;

  protected abstract setVisible(visible: boolean): void;

  protected static wrap(offset: number, size: number): number {
    const half = size * 0.5;
    let wrapped = ((offset + half) % size) - half;
    if (wrapped < -half) wrapped += size;
    return wrapped;
  }
}
