import { PLAYER } from '../../../Config/player';
import type { StaminaUse } from '../../../Types/player';

export default class PlayerStamina {
  private restTime: number;

  public value: number;
  public bonus: number;
  public isResting: boolean; // false holds the refill back
  public isExhausted: boolean; // emptied, locked until full again

  public constructor() {
    this.restTime = 0;
    this.bonus = 0;
    this.value = PLAYER.stamina.max;
    this.isResting = true;
    this.isExhausted = false;
  }

  public get canSprint(): boolean {
    return !this.isExhausted;
  }

  public get fraction(): number {
    return this.value / PLAYER.stamina.max;
  }

  public get bonusRings(): number {
    return this.bonus / PlayerStamina.ring();
  }

  public get isBonusFull(): boolean {
    return (
      this.bonus >= PlayerStamina.ring() * PLAYER.stamina.bonusRings - 1e-3
    );
  }

  public get isFull(): boolean {
    return this.value >= PLAYER.stamina.max - 1e-3 && !this.isExhausted;
  }

  public canSpend(amount: number): boolean {
    return !this.isExhausted && this.value + this.bonus >= amount - 1e-3;
  }

  public spend(amount: number, restTime: number): void {
    this.take(amount);
    this.restTime = PLAYER.stamina.regenDelay - restTime;
  }

  public addBonus(rings: number): void {
    const ring = PlayerStamina.ring();
    this.bonus = Math.min(
      ring * PLAYER.stamina.bonusRings,
      this.bonus + rings * ring,
    );
  }

  public refill(): void {
    this.value = PLAYER.stamina.max;
    this.isExhausted = false;
    this.restTime = 0;
  }

  public update(fixedDelta: number, use: StaminaUse, drainScale = 1): void {
    const { stamina } = PLAYER;
    let drain = 0;
    if (use.sprinting) drain += stamina.sprintDrain;
    if (use.climbing) drain += stamina.climbDrain;
    if (use.swimSprinting) drain += stamina.swimSprintDrain;
    else if (use.swimming) drain += stamina.swimDrain;
    if (use.paddling) drain += stamina.paddleDrain;

    if (drain > 0) {
      this.restTime = 0;
      this.take(drain * drainScale * fixedDelta);
    } else if (this.isResting) {
      this.restTime += fixedDelta;
      if (this.restTime >= stamina.regenDelay) {
        let rate = this.isExhausted
          ? stamina.regenRate * stamina.exhaustedRegenScale
          : stamina.regenRate;
        if (use.treading) rate *= stamina.treadRegenScale;
        this.value = Math.min(stamina.max, this.value + rate * fixedDelta);
      }
    }
    if (this.isExhausted && this.value >= stamina.max) this.isExhausted = false;
  }

  public reset(): void {
    this.value = PLAYER.stamina.max;
    this.isExhausted = false;
    this.restTime = 0;
  }

  private take(amount: number): void {
    const fromBonus = Math.min(this.bonus, amount);
    this.bonus -= fromBonus;
    this.value = Math.max(0, this.value - (amount - fromBonus));
    if (this.value <= 1e-3) this.isExhausted = true;
  }

  private static ring(): number {
    return PLAYER.stamina.max * PLAYER.stamina.bonusRing;
  }
}
