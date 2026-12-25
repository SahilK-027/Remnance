import { FIRE } from '../../../Config/fire';
import BodyFire from '../../World/Fire/BodyFire';
import type FlameCards from '../../World/Fire/FlameCards';
import type Player from './Player';

export default class PlayerBurn {
  private readonly player: Player;
  private readonly fire: BodyFire;
  private warmth: number; // time spent in the fire, up to catching
  private timeLeft: number;
  private sinceDamage: number;
  private isHeld: boolean; // lit by lava, which hurts on its own

  public constructor(player: Player, flames: FlameCards) {
    this.player = player;
    this.fire = new BodyFire(flames, player.root, FIRE.player.bones);
    this.warmth = 0;
    this.timeLeft = 0;
    this.sinceDamage = 0;
    this.isHeld = false;
  }

  public hold(): void {
    this.isHeld = true;
  }

  public putOut(): void {
    this.isHeld = false;
    this.warmth = 0;
    this.timeLeft = 0;
    this.fire.putOut();
  }

  public update(delta: number, isInFire: boolean, isWet: boolean): void {
    const { player } = this;
    const { catchTime, lasting, every, damage } = FIRE.player;
    this.warmth = isInFire
      ? Math.min(catchTime, this.warmth + delta)
      : Math.max(0, this.warmth - delta);
    const isCaught = isInFire && this.warmth >= catchTime;
    if (isCaught && this.timeLeft <= 0) this.sinceDamage = every;
    const isAlight = isCaught || (isInFire && this.timeLeft > 0);
    if (isAlight) this.timeLeft = lasting;
    else this.timeLeft = Math.max(0, this.timeLeft - delta);
    if (isWet || player.isSwimming) this.timeLeft = 0;
    if (this.timeLeft > 0 && !player.isDowned) {
      this.sinceDamage += delta;
      if (this.sinceDamage >= every) {
        this.sinceDamage = 0;
        player.hurt(damage);
      }
    }
    this.fire.update(delta, this.isHeld || this.timeLeft > 0);
    player.setFireLight(this.fire.strength);
  }
}
