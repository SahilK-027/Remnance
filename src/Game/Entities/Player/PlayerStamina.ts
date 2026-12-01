import { PLAYER } from '../../../Config/player';
import type { StaminaUse } from '../../../Types/player';

export default class PlayerStamina {
  private restTime: number; // s since the last drain

  public value: number;
  public isExhausted: boolean; // emptied, locked until full again

  public constructor() {
    this.restTime = 0;
    this.value = PLAYER.stamina.max;
    this.isExhausted = false;
  }

  public get canSprint(): boolean {
    return !this.isExhausted;
  }

  public get fraction(): number {
    return this.value / PLAYER.stamina.max;
  }

  public step(fixedDelta: number, use: StaminaUse): void {
    const { stamina } = PLAYER;
    let drain = 0;
    if (use.sprinting) drain += stamina.sprintDrain;
    if (use.climbing) drain += stamina.climbDrain;
    if (use.swimSprinting) drain += stamina.swimSprintDrain;
    else if (use.swimming) drain += stamina.swimDrain;
    if (use.paddling) drain += stamina.paddleDrain;

    if (drain > 0) {
      this.restTime = 0;
      this.value = Math.max(0, this.value - drain * fixedDelta);
      if (this.value <= 0) this.isExhausted = true;
    } else {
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
}
