import * as THREE from 'three';
import { DUCK_STATE, DUCKS } from '../../../Config/ducks';
import type {
  Duck,
  DuckActivity,
  DuckClips,
  DuckEvents,
  DuckMotionSetup,
  DuckPlace,
} from '../../../Types/ducks';
import type EventEmitter from '../../Core/EventEmitter';
import { enterState } from '../../Sim/Behaviour/stateMachine';
import { shortestAngle } from '../../Utils/angle';
import { pickWeighted, rollRange } from '../../Utils/random';
import type DuckWaters from './DuckWaters';
import { playDuckClip } from './duckClips';

export default class DuckSwim {
  private static readonly SPOT_TRIES = 8;
  private static readonly ARRIVE = 0.2;
  private static readonly SHORTEST = 2; // a nearer spot is not worth the swim
  private static readonly WAYS = 12;

  private readonly waters: DuckWaters;
  private readonly clips: DuckClips;
  private readonly random: () => number;
  private readonly events: EventEmitter<DuckEvents>;

  public constructor(setup: DuckMotionSetup) {
    this.waters = setup.waters;
    this.clips = setup.clips;
    this.random = setup.random;
    this.events = setup.events;
  }

  public float(duck: Duck, next: DuckActivity | null = null): void {
    enterState(duck.clock, DUCK_STATE.float);
    duck.timer = rollRange(DUCKS.floatTime, this.random);
    if (next) duck.timer *= 0.3;
    duck.next = next;
    playDuckClip(duck, 'float');
  }

  public watch(duck: Duck): void {
    enterState(duck.clock, DUCK_STATE.alert);
    duck.timer = rollRange(DUCKS.watchTime, this.random);
    playDuckClip(duck, 'alert');
  }

  public flee(duck: Duck): void {
    enterState(duck.clock, DUCK_STATE.flee);
    duck.timer = 0;
    playDuckClip(duck, 'flee');
  }

  public calm(duck: Duck): void {
    this.float(duck, this.random() < DUCKS.flapAfter.flee ? 'flap' : null);
  }

  public update(duck: Duck, delta: number, feet: THREE.Vector3): void {
    const { state } = duck.clock;
    switch (state) {
      case DUCK_STATE.float:
        this.glide(duck, delta);
        duck.timer -= delta;
        if (duck.timer <= 0) this.choose(duck);
        break;
      case DUCK_STATE.swim:
        this.updateSwim(duck, delta);
        break;
      case DUCK_STATE.eat:
      case DUCK_STATE.preen:
      case DUCK_STATE.flap:
        this.glide(duck, delta);
        duck.timer -= delta;
        if (duck.timer <= 0) this.finish(duck);
        break;
      case DUCK_STATE.alert: {
        const away = Math.atan2(duck.x - feet.x, duck.z - feet.z);
        this.turn(duck, away, DUCKS.swim.turn * 0.4 * delta);
        this.glide(duck, delta);
        duck.timer -= delta;
        if (duck.timer > 0) break;
        duck.ignore = rollRange(DUCKS.ignoreTime, this.random);
        this.startSwim(duck);
        break;
      }
      case DUCK_STATE.flee:
        this.updateFlee(duck, delta, feet);
        break;
      case DUCK_STATE.takeoff:
      case DUCK_STATE.fly:
      case DUCK_STATE.land:
      case DUCK_STATE.dying:
      case DUCK_STATE.dead:
      case DUCK_STATE.gone:
        break;
    }
  }

  private choose(duck: Duck): void {
    const { flock, next } = duck;
    duck.next = null;
    const isAstray =
      Math.hypot(duck.x - flock.x, duck.z - flock.z) > DUCKS.raft.spread;
    const activity = isAstray
      ? 'swim'
      : (next ?? pickWeighted(DUCKS.activities, this.random).state);
    switch (activity) {
      case 'swim':
        this.startSwim(duck);
        break;
      case 'eat':
      case 'preen':
        this.start(duck, activity);
        this.inviteOthers(duck, activity);
        break;
      case 'flap':
        this.start(duck, activity);
        this.events.emit('flapped', duck);
        break;
      case 'float':
        this.float(duck);
        break;
    }
  }

  private start(duck: Duck, activity: 'eat' | 'preen' | 'flap'): void {
    enterState(duck.clock, DUCK_STATE[activity]);
    duck.timer = this.clips[activity].duration;
    playDuckClip(duck, activity);
  }

  private finish(duck: Duck): void {
    const isPreened = duck.clock.state === DUCK_STATE.preen;
    const flaps = isPreened && this.random() < DUCKS.flapAfter.preen;
    this.float(duck, flaps ? 'flap' : null);
  }

  private inviteOthers(duck: Duck, activity: DuckActivity): void {
    for (const other of duck.flock.members) {
      if (other === duck || other.clock.state !== DUCK_STATE.float) continue;
      if (Math.hypot(other.x - duck.x, other.z - duck.z) > DUCKS.copyRadius)
        continue;
      if (this.random() > DUCKS.copyChance) continue;
      other.next = activity;
      other.timer = 0.5 + this.random() * 1.4;
    }
  }

  private startSwim(duck: Duck): void {
    const { flock } = duck;
    const { spread } = DUCKS.raft;
    for (let i = 0; i < DuckSwim.SPOT_TRIES; i++) {
      const angle = this.random() * Math.PI * 2;
      const reach = Math.sqrt(this.random()) * spread * 0.9;
      const x = flock.x + Math.sin(angle) * reach;
      const z = flock.z + Math.cos(angle) * reach;
      if (Math.hypot(x - duck.x, z - duck.z) < DuckSwim.SHORTEST) continue;
      if (!this.waters.isOpen(x, z) || DuckSwim.isCrowded(duck, x, z)) continue;
      duck.targetX = x;
      duck.targetZ = z;
      enterState(duck.clock, DUCK_STATE.swim);
      playDuckClip(duck, 'swim');
      return;
    }
    this.float(duck);
  }

  private updateSwim(duck: Duck, delta: number): void {
    const { speed, turn } = DUCKS.swim;
    const dx = duck.targetX - duck.x;
    const dz = duck.targetZ - duck.z;
    const distance = Math.hypot(dx, dz);
    if (
      distance < DuckSwim.ARRIVE ||
      !this.waters.isOpenAhead(duck, duck.yaw, DUCKS.water.lookAhead * 0.5)
    ) {
      this.float(duck);
      return;
    }
    const wanted = Math.atan2(dx, dz);
    this.turn(duck, wanted, turn * delta);
    const facing = Math.max(0.25, Math.cos(shortestAngle(duck.yaw, wanted)));
    const near = Math.min(1, 0.35 + distance);
    this.advance(duck, speed * facing * near, DUCKS.swim.ease, delta);
  }

  private updateFlee(duck: Duck, delta: number, feet: THREE.Vector3): void {
    const { speed, turn, ease, rethink } = DUCKS.flee;
    duck.timer -= delta;
    if (duck.timer <= 0) {
      duck.timer = rethink * (0.8 + this.random() * 0.4);
      const yaw = this.escapeWay(duck, feet);
      duck.targetX = duck.x + Math.sin(yaw) * 4;
      duck.targetZ = duck.z + Math.cos(yaw) * 4;
    }
    const wanted = Math.atan2(duck.targetX - duck.x, duck.targetZ - duck.z);
    this.turn(duck, wanted, turn * delta);
    const facing = Math.max(0.3, Math.cos(shortestAngle(duck.yaw, wanted)));
    this.advance(duck, speed * facing, ease, delta);
  }

  private escapeWay(duck: Duck, feet: DuckPlace): number {
    const away = Math.atan2(duck.x - feet.x, duck.z - feet.z);
    let best = away;
    let bestScore = -Infinity;
    for (let i = 0; i < DuckSwim.WAYS; i++) {
      const yaw = away + (i / DuckSwim.WAYS) * Math.PI * 2;
      let score =
        Math.cos(yaw - away) * 2 + Math.cos(shortestAngle(duck.yaw, yaw)) * 0.4;
      for (const reach of DUCKS.flee.reach)
        if (!this.waters.isOpenAhead(duck, yaw, reach)) score -= 1.6;
      if (score <= bestScore) continue;
      best = yaw;
      bestScore = score;
    }
    return best;
  }

  private glide(duck: Duck, delta: number): void {
    this.advance(duck, 0, DUCKS.swim.ease, delta);
    const { sway } = DUCKS.swim;
    duck.yaw += Math.cos(duck.clock.elapsed * 0.7 + duck.phase) * sway * delta;
  }

  private advance(
    duck: Duck,
    speed: number,
    ease: number,
    delta: number,
  ): void {
    duck.speed += (speed - duck.speed) * Math.min(1, delta * ease);
    let moveX = Math.sin(duck.yaw) * duck.speed * delta;
    let moveZ = Math.cos(duck.yaw) * duck.speed * delta;
    for (const other of duck.flock.members) {
      if (other === duck || other.clock.state >= DUCK_STATE.takeoff) continue;
      const dx = duck.x - other.x;
      const dz = duck.z - other.z;
      const gap = Math.max(1e-3, Math.hypot(dx, dz));
      const { space } = DUCKS.raft;
      if (gap >= space) continue;
      const { push: gentle, shove } = DUCKS.water;
      const close = Math.max(0, 1 - gap / shove.within);
      const apart = (1 - gap / space) * gentle + close * shove.speed;
      const push = (apart * delta) / gap;
      moveX += dx * push;
      moveZ += dz * push;
    }
    if (this.waters.canMove(duck, duck.x + moveX, duck.z + moveZ)) {
      duck.x += moveX;
      duck.z += moveZ;
      return;
    }
    if (this.waters.canMove(duck, duck.x + moveX, duck.z)) duck.x += moveX;
    else if (this.waters.canMove(duck, duck.x, duck.z + moveZ)) duck.z += moveZ;
    else duck.speed *= Math.max(0, 1 - delta * 6);
  }

  private turn(duck: Duck, wanted: number, step: number): void {
    const off = shortestAngle(duck.yaw, wanted);
    duck.yaw += THREE.MathUtils.clamp(off, -step, step);
  }

  private static isCrowded(duck: Duck, x: number, z: number): boolean {
    const { space } = DUCKS.raft;
    return duck.flock.members.some(
      (other) =>
        other !== duck &&
        (Math.hypot(other.x - x, other.z - z) < space ||
          (other.clock.state === DUCK_STATE.swim &&
            Math.hypot(other.targetX - x, other.targetZ - z) < space)),
    );
  }
}
