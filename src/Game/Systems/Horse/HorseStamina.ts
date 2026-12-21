import { HORSE } from '../../../Config/horse';

export default class HorseStamina {
  private value: number;
  private restTime: number; // s since the last gallop

  public isExhausted: boolean; // emptied, no gallop until full again

  public constructor() {
    this.value = HORSE.stamina.max;
    this.restTime = 0;
    this.isExhausted = false;
  }

  public get fraction(): number {
    return this.value / HORSE.stamina.max;
  }

  public refill(): void {
    this.value = HORSE.stamina.max;
    this.isExhausted = false;
  }

  public update(delta: number, isGalloping: boolean): void {
    const { max, gallopDrain, regenDelay, regenRate, exhaustedRegenScale } =
      HORSE.stamina;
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
