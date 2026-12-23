import type { MountConfig } from '../../../Types/mount';

export default class MountStamina {
  private readonly config: MountConfig['stamina'];
  private value: number;
  private restTime: number;

  public isExhausted: boolean;

  public constructor(config: MountConfig['stamina']) {
    this.config = config;
    this.value = config.max;
    this.restTime = 0;
    this.isExhausted = false;
  }

  public get fraction(): number {
    return this.value / this.config.max;
  }

  public refill(): void {
    this.value = this.config.max;
    this.isExhausted = false;
  }

  public update(delta: number, isGalloping: boolean): void {
    const { max, gallopDrain, regenDelay, regenRate, exhaustedRegenScale } =
      this.config;
    if (isGalloping) {
      this.restTime = 0;
      this.value = Math.max(0, this.value - gallopDrain * delta);
      if (this.value <= 0) this.isExhausted = true;
      return;
    }
    this.restTime += delta;
    if (this.restTime < regenDelay) return;
    const rate = this.isExhausted ? regenRate * exhaustedRegenScale : regenRate;
    this.value = Math.min(max, this.value + rate * delta);
    if (this.value >= max) this.isExhausted = false;
  }
}
