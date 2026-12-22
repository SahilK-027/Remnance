import * as THREE from 'three';
import { PLAYER } from '../../../Config/player';
import type { PlayerHealthEvents } from '../../../Types/player';
import EventEmitter from '../../Core/EventEmitter';

export default class PlayerHealth {
  private static readonly ROUNDING = 1000;
  private static readonly TELEPORT_DISTANCE = 30; // m in one step
  private static readonly MIN_FALL_DAMAGE = 0.5; // hearts
  private static readonly DOWNED_FLASH = 0.55;
  private static readonly FLASH_ATTACK = 1.4;
  private static readonly FLASH_PEAK = 0.85;
  private static readonly BLACK_AT =
    PLAYER.health.deathWatch + PLAYER.health.deathFade; // s after going down

  private sinceHit: number; // s
  private regenTimer: number; // s
  private fallPeak: number | null; // m, highest feet height while airborne
  private lastFeetY: number | null; // m
  private downTime: number | null; // s since going down
  private wakeTime: number | null; // s since waking
  private hurtTime: number; // s of flash left
  private immuneTime: number; // s until a creature's hit can land again

  public readonly events: EventEmitter<PlayerHealthEvents>;
  public value: number; // hearts
  public gold: number; // hearts
  public isDowned: boolean;
  public flash: number; // 0 to 1, red mix on Inyo

  public constructor() {
    this.sinceHit = Number.POSITIVE_INFINITY;
    this.regenTimer = 0;
    this.fallPeak = null;
    this.lastFeetY = null;
    this.downTime = null;
    this.wakeTime = null;
    this.hurtTime = 0;
    this.immuneTime = 0;
    this.events = new EventEmitter();
    this.value = PLAYER.health.max;
    this.gold = 0;
    this.isDowned = false;
    this.flash = 0;
  }

  public get isCollapsed(): boolean {
    return this.downTime !== null && this.downTime < PlayerHealth.BLACK_AT;
  }

  public get darkness(): number {
    const { health } = PLAYER;
    if (this.downTime !== null) {
      const fade = THREE.MathUtils.clamp(
        (this.downTime - health.deathWatch) / health.deathFade,
        0,
        1,
      );
      return fade * fade;
    }
    if (this.wakeTime !== null) {
      const fade = Math.max(0, 1 - this.wakeTime / health.wakeFade);
      return fade * fade;
    }
    return 0;
  }

  public takeHit(damage: number): boolean {
    if (this.isDowned || this.immuneTime > 0) return false;
    this.immuneTime = PLAYER.health.hitImmuneTime;
    this.hurt(damage);
    return true;
  }

  public hurt(damage: number): void {
    const fromGold = Math.min(this.gold, damage);
    this.gold = PlayerHealth.round(this.gold - fromGold);
    this.value = Math.max(
      0,
      PlayerHealth.round(this.value - (damage - fromGold)),
    );
    this.hurtTime = PLAYER.health.flashTime;
    this.sinceHit = 0;
    this.regenTimer = 0;
    if (this.value <= 0 && !this.isDowned) {
      this.isDowned = true;
      this.downTime = 0;
    }
  }

  public heal(hearts: number, gold: boolean): void {
    const { max, goldMax } = PLAYER.health;
    this.value = Math.min(max, PlayerHealth.round(this.value + hearts));
    if (gold) this.gold = goldMax;
  }

  public load(hearts: number, gold: number): void {
    const { max, goldMax } = PLAYER.health;
    this.value = THREE.MathUtils.clamp(hearts, 0.25, max);
    this.gold = THREE.MathUtils.clamp(gold, 0, goldMax);
  }

  public restore(): void {
    this.value = PLAYER.health.max;
    this.gold = 0;
    this.regenTimer = 0;
  }

  public trackFall(feetY: number, isGrounded: boolean, isSafe: boolean): void {
    const teleported =
      Math.abs(feetY - (this.lastFeetY ?? feetY)) >
      PlayerHealth.TELEPORT_DISTANCE;
    this.lastFeetY = feetY;
    if (teleported || this.isDowned || isSafe) {
      this.fallPeak = null;
      return;
    }
    if (!isGrounded) {
      this.fallPeak = Math.max(this.fallPeak ?? feetY, feetY);
      return;
    }
    if (this.fallPeak === null) return;

    const drop = this.fallPeak - feetY;
    this.fallPeak = null;
    const { health } = PLAYER;
    if (drop <= health.fallSafeHeight) return;
    const hearts = (drop - health.fallSafeHeight) / health.fallMetresPerHeart;
    this.hurt(
      Math.max(PlayerHealth.MIN_FALL_DAMAGE, Math.round(hearts * 2) / 2),
    );
  }

  public update(delta: number, regenScale = 1): void {
    this.updateFlash(delta);
    this.sinceHit += delta;
    this.immuneTime = Math.max(0, this.immuneTime - delta);
    this.updateDeath(delta);
    if (this.isDowned || this.value >= PLAYER.health.max) return;
    if (this.sinceHit < PLAYER.health.regenDelay / regenScale) return;

    this.regenTimer += delta;
    if (this.regenTimer >= PLAYER.health.regenEvery / regenScale) {
      this.regenTimer = 0;
      this.value = Math.min(PLAYER.health.max, this.value + 1);
      this.events.emit('regen');
    }
  }

  public destroy(): void {
    this.events.destroy();
  }

  private updateFlash(delta: number): void {
    if (this.hurtTime > 0 || this.isDowned) {
      this.hurtTime = Math.max(0, this.hurtTime - delta);
      this.flash = this.isDowned
        ? PlayerHealth.DOWNED_FLASH
        : Math.min(
            1,
            (this.hurtTime / PLAYER.health.flashTime) *
              PlayerHealth.FLASH_ATTACK,
          ) * PlayerHealth.FLASH_PEAK;
    } else {
      this.flash = 0;
    }
  }

  private updateDeath(delta: number): void {
    const { health } = PLAYER;
    if (this.wakeTime !== null) {
      this.wakeTime += delta;
      if (this.wakeTime >= health.wakeFade) this.wakeTime = null;
    }
    if (this.downTime === null) return;

    const before = this.downTime;
    this.downTime += delta;
    if (
      before < PlayerHealth.BLACK_AT &&
      this.downTime >= PlayerHealth.BLACK_AT
    ) {
      this.events.emit('respawn');
    }
    if (this.downTime >= PlayerHealth.BLACK_AT + health.deathHold) {
      this.isDowned = false;
      this.hurtTime = 0;
      this.downTime = null;
      this.wakeTime = 0;
    }
  }

  private static round(hearts: number): number {
    return Math.round(hearts * PlayerHealth.ROUNDING) / PlayerHealth.ROUNDING;
  }
}
