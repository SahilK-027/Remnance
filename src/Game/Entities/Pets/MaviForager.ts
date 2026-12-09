import type * as THREE from 'three';
import type { ForageSpot } from '../../../Types/forage';
import type { FoodFind, ForagerSetup } from '../../../Types/pets';

export default class MaviForager {
  private readonly setup: ForagerSetup;
  private spot: ForageSpot | null;
  private waitTime: number; // s to the next look

  public constructor(setup: ForagerSetup) {
    this.setup = setup;
    this.spot = null;
    this.waitTime = setup.config.every;
  }

  public get find(): FoodFind | null {
    return this.spot;
  }

  public get secondsToLook(): number {
    return this.waitTime;
  }

  public lookNow(): void {
    this.waitTime = 0;
  }

  public update(delta: number, feet: THREE.Vector3): boolean {
    this.dropIfDone(feet);
    if ((this.waitTime -= delta) > 0) return false;
    const config = this.setup.config;
    if (this.setup.isIndoors()) {
      this.waitTime = config.retry;
      return false;
    }
    const previous = this.spot;
    const score = this.scorer();
    const spot = this.setup.forage.findBest(
      feet,
      config.radius,
      (next, distanceSq) =>
        next === previous ? Infinity : score(next, distanceSq),
    );
    if (
      !spot ||
      Math.hypot(feet.x - spot.x, feet.z - spot.z) < config.minDistance
    ) {
      if (previous) this.drop();
      this.waitTime = config.retry;
      return false;
    }
    this.spot = spot;
    this.waitTime = config.every;
    this.setup.events.emit('foodSpotted', spot);
    return true;
  }

  private dropIfDone(feet: THREE.Vector3): void {
    const spot = this.spot;
    if (!spot) return;
    const config = this.setup.config;
    const distance = Math.hypot(feet.x - spot.x, feet.z - spot.z);
    if (
      !this.setup.isOpen(spot.x, spot.z) ||
      distance < config.handedOver ||
      distance > config.leash ||
      !this.setup.forage.isPickable(spot) ||
      !this.setup.isMarked()
    )
      this.drop();
  }

  private drop(): void {
    this.spot = null;
    this.setup.events.emit('foodGone');
  }

  private scorer(): (spot: ForageSpot, distanceSq: number) => number {
    const { config, carried, isOpen } = this.setup;
    const isHurt = this.setup.healthShare() < config.lowHearts;
    return (spot, distanceSq) => {
      if (!isOpen(spot.x, spot.z)) return Infinity;
      let value =
        Math.sqrt(distanceSq) + carried(spot.food) * config.perCarried;
      if (isHurt && spot.item === 'mushroom') value -= config.mushroomBonus;
      return value;
    };
  }
}
