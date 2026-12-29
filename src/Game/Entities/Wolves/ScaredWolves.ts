import { WOLF_STATE, WOLVES } from '../../../Config/wolves';
import type { Wolf, WolfSenses } from '../../../Types/wolves';
import type WolfBrain from './WolfBrain';

export default class ScaredWolves {
  private readonly config = WOLVES.wild.scared;
  private readonly brain: WolfBrain;
  private readonly senses: Readonly<WolfSenses>;
  private readonly followed: Map<Wolf, number>; // time she has been too close
  private readonly growling: Map<Wolf, number>; // time of its growl left
  private readonly standing: Set<Wolf>; // turned to fight, does not lose heart twice

  public constructor(brain: WolfBrain, senses: Readonly<WolfSenses>) {
    this.brain = brain;
    this.senses = senses;
    this.followed = new Map();
    this.growling = new Map();
    this.standing = new Set();
  }

  public watch(wolf: Wolf, delta: number, distance: number): void {
    const { pack } = wolf;
    if (this.standing.has(wolf)) {
      if (pack.isHunting) pack.isBroken = true;
      else if (wolf.calm <= 0 && wolf.clock.state === WOLF_STATE.wander)
        this.standing.delete(wolf);
    }
    if (this.growling.has(wolf)) return;
    if (!this.isCornered(wolf, distance)) {
      this.followed.delete(wolf);
      return;
    }
    const time = (this.followed.get(wolf) ?? 0) + delta;
    this.followed.set(wolf, time);
    if (time >= this.config.patience) this.turn(wolf);
  }

  public growl(wolf: Wolf, delta: number, distance: number): boolean {
    const time = this.growling.get(wolf);
    if (time === undefined) return false;
    if (wolf.clock.state !== WOLF_STATE.alert) {
      this.growling.delete(wolf);
      return false;
    }
    const { brain, senses } = this;
    if (time > 0) {
      this.growling.set(wolf, time - delta);
      wolf.clock.elapsed += delta;
      wolf.turnScale = 1;
      brain.faceTo(wolf, Math.atan2(senses.x - wolf.x, senses.z - wolf.z));
      return true;
    }
    this.growling.delete(wolf);
    if (distance > this.config.letGo || !this.canFight(wolf)) {
      const { calm } = wolf;
      brain.goHome(wolf);
      wolf.calm = Math.max(wolf.calm, calm);
      return true;
    }
    wolf.calm = 0;
    this.standing.add(wolf);
    brain.engage(wolf, distance);
    return true;
  }

  private isCornered(wolf: Wolf, distance: number): boolean {
    const { state, elapsed } = wolf.clock;
    const { headStart, tooClose } = this.config;
    const isScared =
      wolf.calm > 0 &&
      (state === WOLF_STATE.wander ||
        (state === WOLF_STATE.return && elapsed > headStart));
    return isScared && distance < tooClose && this.canFight(wolf);
  }

  private canFight(wolf: Wolf): boolean {
    const { senses } = this;
    const home = Math.hypot(wolf.x - wolf.homeX, wolf.z - wolf.homeZ);
    const { leashRadius } = this.brain.rangeOf(wolf);
    return (
      senses.isPresent &&
      senses.isReachable &&
      !senses.isDowned &&
      senses.region === wolf.region &&
      home < leashRadius * this.config.leashShare
    );
  }

  private turn(wolf: Wolf): void {
    this.followed.delete(wolf);
    wolf.fleeTime = 0;
    wolf.prey = null;
    this.growling.set(wolf, this.brain.growl(wolf));
  }
}
