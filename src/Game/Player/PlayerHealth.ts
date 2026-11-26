import { PLAYER } from '../../Config/player';

export default class PlayerHealth {
  private static readonly ROUNDING = 1000;
  private static readonly TELEPORT_DISTANCE = 30; // m in one step
  private static readonly MIN_FALL_DAMAGE = 0.5; // hearts

  private sinceHit: number; // s
  private regenTimer: number; // s
  private fallPeak: number | null; // m, highest feet height while airborne
  private lastFeetY: number | null; // m

  public value: number; // hearts
  public gold: number; // hearts
  public isDowned: boolean;

  public constructor() {
    this.sinceHit = Number.POSITIVE_INFINITY;
    this.regenTimer = 0;
    this.fallPeak = null;
    this.lastFeetY = null;
    this.value = PLAYER.health.max;
    this.gold = 0;
    this.isDowned = false;
  }

  public hurt(damage: number): void {
    const fromGold = Math.min(this.gold, damage);
    this.gold = PlayerHealth.round(this.gold - fromGold);
    this.value = Math.max(
      0,
      PlayerHealth.round(this.value - (damage - fromGold)),
    );
    this.sinceHit = 0;
    this.regenTimer = 0;
    if (this.value <= 0) this.isDowned = true;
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

  public update(delta: number): void {
    this.sinceHit += delta;
    if (this.isDowned || this.value >= PLAYER.health.max) return;
    if (this.sinceHit < PLAYER.health.regenDelay) return;

    this.regenTimer += delta;
    if (this.regenTimer >= PLAYER.health.regenEvery) {
      this.regenTimer = 0;
      this.value = Math.min(PLAYER.health.max, this.value + 1);
    }
  }

  private static round(hearts: number): number {
    return Math.round(hearts * PlayerHealth.ROUNDING) / PlayerHealth.ROUNDING;
  }
}
