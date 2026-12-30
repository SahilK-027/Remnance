import * as THREE from 'three';
import { SHRINE_TRAVEL } from '../../../Config/shrines';
import type {
  ShrineTravelEvents,
  ShrineTravelState,
} from '../../../Types/shrines';
import EventEmitter from '../../Core/EventEmitter';
import type Player from '../../Entities/Player/Player';

interface TravelTween {
  readonly from: number;
  readonly to: number;
  readonly duration: number;
  readonly apply: (value: number) => void;
  readonly resolve: () => void;
  readonly isLinear: boolean; // the gather eases each mote itself
  elapsed: number;
}

export default class ShrineTravel {
  private readonly player: Player;
  private readonly tweens: TravelTween[];
  private gatherElapsed: number;
  private coverAmount: number;

  public readonly events: EventEmitter<ShrineTravelEvents>;
  public state: ShrineTravelState;
  public returnPoint: THREE.Vector3 | null; // spot beside the shrine base, saved in place of the hall
  public returnYaw: number;

  public constructor(player: Player) {
    this.player = player;
    this.tweens = [];
    this.gatherElapsed = 0;
    this.coverAmount = 0;
    this.events = new EventEmitter();
    this.state = 'outside';
    this.returnPoint = null;
    this.returnYaw = 0;
  }

  public get isBusy(): boolean {
    return this.state === 'entering' || this.state === 'exiting';
  }

  public get cover(): number {
    return this.coverAmount;
  }

  public async enter(color: number, build: () => Promise<void>): Promise<void> {
    if (this.state !== 'outside') return;
    this.state = 'entering';
    this.events.emit('entering');
    this.returnPoint = this.player.position.clone();
    this.returnYaw = this.player.facing;
    try {
      await this.travel(color, build);
      this.state = 'inside';
    } catch (error) {
      this.reset();
      throw error;
    }
  }

  public async leave(color: number, swap: () => Promise<void>): Promise<void> {
    if (this.state !== 'inside') return;
    this.state = 'exiting';
    try {
      await this.travel(color, swap);
    } finally {
      this.reset();
    }
  }

  public update(delta: number): void {
    this.gatherElapsed += delta;
    for (let i = this.tweens.length - 1; i >= 0; i--) {
      const tween = this.tweens[i];
      if (!tween) continue;
      tween.elapsed = Math.min(tween.duration, tween.elapsed + delta);
      const progress = tween.duration > 0 ? tween.elapsed / tween.duration : 1;
      const eased = tween.isLinear
        ? progress
        : progress * progress * (3 - 2 * progress);
      tween.apply(THREE.MathUtils.lerp(tween.from, tween.to, eased));
      if (progress < 1) continue;
      this.tweens.splice(i, 1);
      tween.resolve();
    }
  }

  public destroy(): void {
    for (const tween of this.tweens) tween.resolve();
    this.tweens.length = 0;
    this.reset();
    this.events.destroy();
  }

  private async travel(
    color: number,
    swap: () => Promise<void>,
  ): Promise<void> {
    const {
      dissolveOut,
      dissolveIn,
      coverFade,
      settle,
      gather,
      gatherHandOff,
    } = SHRINE_TRAVEL;
    this.player.isControlLocked = true;
    this.player.dissolve.setColor(color);
    try {
      await this.tween(0, 1, dissolveOut, this.setBurn);
      await this.tween(0, 1, coverFade, this.setCover);
      await swap();
      await this.wait(settle);
      await this.tween(1, 0, coverFade, this.setCover);
      this.gatherElapsed = 0;
      const gathered = this.tween(0, 1, gather, this.setGather, true);
      await this.wait(gather * gatherHandOff);
      await this.tween(1, 0, dissolveIn, this.setBurn);
      await gathered;
    } finally {
      this.player.isControlLocked = false;
    }
  }

  private reset(): void {
    this.setBurn(0);
    this.setCover(0);
    this.player.dissolve.setGather(0, 0);
    this.player.isControlLocked = false;
    this.state = 'outside';
    this.returnPoint = null;
  }

  private tween(
    from: number,
    to: number,
    duration: number,
    apply: (value: number) => void,
    isLinear = false,
  ): Promise<void> {
    apply(from);
    return new Promise((resolve) => {
      this.tweens.push({
        from,
        to,
        duration,
        apply,
        resolve,
        isLinear,
        elapsed: 0,
      });
    });
  }

  private wait(duration: number): Promise<void> {
    return this.tween(0, 1, duration, () => undefined);
  }

  private readonly setBurn = (value: number): void => {
    this.player.dissolve.amount = value;
  };

  private readonly setCover = (value: number): void => {
    this.coverAmount = value;
  };

  private readonly setGather = (value: number): void => {
    this.player.dissolve.setGather(value, this.gatherElapsed);
  };
}
