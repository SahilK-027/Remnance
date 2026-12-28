import * as THREE from 'three';
import { DUCK_STATE, DUCKS } from '../../../Config/ducks';
import { WATER } from '../../../Config/water';
import type {
  Duck,
  DuckClips,
  DuckEvents,
  DuckMotionSetup,
  DuckPlace,
} from '../../../Types/ducks';
import type EventEmitter from '../../Core/EventEmitter';
import { enterState } from '../../Sim/Behaviour/stateMachine';
import { shortestAngle } from '../../Utils/angle';
import type DuckWaters from './DuckWaters';
import { playDuckClip } from './duckClips';

export default class DuckFlight {
  private static readonly TURN_FIRST = 5; // while it turns to its run
  private static readonly RUN_WAYS = 12;
  private static readonly RUN_CHECKS = [1.5, 3, 4.5] as const;
  private static readonly NEAR = 14; // from the landing it may turn tighter
  private static readonly DESCENT_LEAD = 0.467; // of the way down flown before the landing clip
  private static readonly DESCENT_TIME = 1.233; // from there until it touches the water
  private static readonly DESCENT_CURVE = 1.4;
  private static readonly PITCH_RATE = 5;
  private static readonly LOOK_TIMES = [0.4, 0.8, 1.3, 2, 2.8, 3.6]; // ahead of it the land is checked
  private static readonly CLIMB_SHARE = 0.85; // of the fastest climb, counted on to clear that land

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

  public start(
    duck: Duck,
    target: DuckPlace,
    delay: number,
    haste: number,
  ): void {
    const { flight } = DUCKS;
    duck.targetX = target.x;
    duck.targetZ = target.z;
    duck.haste = haste;
    duck.next = null;
    duck.cruiseSpeed =
      flight.speed * Math.sqrt(haste) + this.spread(flight.speedSpread);
    duck.cruiseHeight = flight.height + this.spread(flight.heightSpread);
    if (duck.clock.state >= DUCK_STATE.takeoff) return;
    duck.delay = delay;
    duck.runYaw = this.runWay(duck);
    enterState(duck.clock, DUCK_STATE.takeoff);
  }

  public isDown(duck: Duck): boolean {
    return (
      duck.clock.state === DUCK_STATE.land &&
      duck.clock.elapsed >= this.clips.land.duration
    );
  }

  public update(duck: Duck, delta: number): void {
    const { state } = duck.clock;
    if (state === DUCK_STATE.takeoff) this.updateTakeoff(duck, delta);
    else if (state === DUCK_STATE.fly) this.updateFly(duck, delta);
    else if (state === DUCK_STATE.land) this.updateLand(duck, delta);
  }

  private updateTakeoff(duck: Duck, delta: number): void {
    const { smoothstep } = THREE.MathUtils;
    const { speed, runFrom, runUntil, liftAt, lift } = DUCKS.takeoff;
    const off = shortestAngle(duck.yaw, duck.runYaw);
    const step = DuckFlight.TURN_FIRST * delta;
    duck.yaw += THREE.MathUtils.clamp(off, -step, step);
    if (duck.delay > 0) {
      duck.delay -= delta;
      duck.clock.elapsed = 0;
      return;
    }
    if (duck.current !== 'takeoff') {
      duck.actions.takeoff.timeScale = duck.haste;
      playDuckClip(duck, 'takeoff', DUCKS.joinFade * 1.5);
      this.events.emit('tookOff', duck);
    }
    const time = duck.clock.elapsed * duck.haste;
    duck.speed = speed * duck.haste * smoothstep(time, runFrom, runUntil);
    this.advance(duck, delta);
    const height = lift * Math.max(0, time - liftAt) ** 1.5;
    duck.climb = 1.5 * lift * Math.sqrt(Math.max(0, time - liftAt));
    this.rise(duck, WATER.level + height, delta);
    if (time < this.clips.takeoff.duration) return;
    enterState(duck.clock, DUCK_STATE.fly);
    playDuckClip(duck, 'fly', DUCKS.joinFade);
  }

  private updateFly(duck: Duck, delta: number): void {
    const { flight, touchdown } = DUCKS;
    const { climb } = flight;
    const dx = duck.targetX - duck.x;
    const dz = duck.targetZ - duck.z;
    const distance = Math.hypot(dx, dz);
    const near = Math.min(1, distance / DuckFlight.NEAR);

    const step = flight.turnRate * (3 - 2 * near) * delta;
    const off = shortestAngle(duck.yaw, Math.atan2(dx, dz));
    const turned = THREE.MathUtils.clamp(off, -step, step);
    duck.yaw += turned;
    const bank = (-turned / Math.max(delta, 1e-4)) * flight.bank;
    duck.bank += (bank - duck.bank) * Math.min(1, delta * 3);

    const surge = flight.acceleration * delta;
    const wanted = Math.min(
      duck.cruiseSpeed,
      touchdown.speed + distance * flight.glide,
    );
    duck.speed += THREE.MathUtils.clamp(wanted - duck.speed, -surge, surge);
    this.advance(duck, delta);

    const wantedClimb = THREE.MathUtils.clamp(
      (this.heightFor(duck, distance) - duck.y) * climb.gain,
      -climb.down,
      climb.up,
    );
    duck.climb += (wantedClimb - duck.climb) * Math.min(1, delta * climb.ease);
    this.rise(duck, duck.y + duck.climb * delta, delta);
    duck.pitch = THREE.MathUtils.damp(
      duck.pitch,
      -Math.atan2(duck.climb, duck.speed) * 0.55,
      DuckFlight.PITCH_RATE,
      delta,
    );
    if (this.canTouchDown(duck, distance)) this.touchDown(duck);
  }

  private updateLand(duck: Duck, delta: number): void {
    const { smoothstep } = THREE.MathUtils;
    const { brakeFrom, brakeUntil } = DUCKS.touchdown;
    const { elapsed } = duck.clock;
    duck.speed =
      duck.startSpeed * (1 - smoothstep(elapsed, brakeFrom, brakeUntil));
    const wasX = duck.x;
    const wasZ = duck.z;
    this.advance(duck, delta);
    const left = this.descent(elapsed) / this.descent(0);
    if (left < 0.1 && !this.waters.isOpen(duck.x, duck.z)) {
      duck.x = wasX;
      duck.z = wasZ;
    }
    this.rise(duck, WATER.level + duck.startHeight * left, delta);
    const settle = Math.max(0, 1 - delta * 5);
    duck.bank *= settle;
    duck.pitch *= settle;
    if (elapsed < this.clips.land.duration) return;
    duck.y = WATER.level;
    duck.bank = 0;
    duck.pitch = 0;
    duck.climb = 0;
  }

  private canTouchDown(duck: Duck, distance: number): boolean {
    const run = this.runLength(duck.speed);
    return (
      distance < run &&
      this.waters.isOpenAhead(duck, duck.yaw, run) &&
      this.waters.isOpenAhead(duck, duck.yaw, run * 0.6)
    );
  }

  private touchDown(duck: Duck): void {
    duck.startHeight = Math.max(0.2, duck.y - WATER.level);
    duck.startSpeed = duck.speed;
    enterState(duck.clock, DUCK_STATE.land);
    playDuckClip(duck, 'land', DUCKS.joinFade);
    this.events.emit('landed', duck);
  }

  private heightFor(duck: Duck, distance: number): number {
    const { flight, touchdown } = DUCKS;
    const left = Math.max(0, distance - this.runLength(duck.speed));
    const slope = WATER.level + touchdown.height + left * flight.slope;
    const reach = Math.min(flight.lookAhead, distance);
    const ahead = this.waters.surface(
      duck.x + Math.sin(duck.yaw) * reach,
      duck.z + Math.cos(duck.yaw) * reach,
    );
    const below = this.waters.surface(duck.x, duck.z);
    const land = Math.max(ahead, below);
    const cruise = Math.min(land + duck.cruiseHeight, slope);
    return land > WATER.level
      ? Math.max(cruise, land + flight.clearance)
      : cruise;
  }

  private rise(duck: Duck, height: number, delta: number): void {
    const { maxRise, floor } = DUCKS.flight;
    const step = maxRise * delta;
    let lowest = this.floorAt(duck.x, duck.z);
    for (const time of DuckFlight.LOOK_TIMES) {
      const reach = duck.speed * time;
      const ahead = this.floorAt(
        duck.x + Math.sin(duck.yaw) * reach,
        duck.z + Math.cos(duck.yaw) * reach,
      );
      lowest = Math.max(
        lowest,
        ahead - maxRise * time * DuckFlight.CLIMB_SHARE,
      );
    }
    const y = THREE.MathUtils.clamp(
      Math.max(height, lowest),
      duck.y - step,
      duck.y + step,
    );
    duck.y = Math.max(y, this.floorAt(duck.x, duck.z) - floor * 0.75);
  }

  private floorAt(x: number, z: number): number {
    const ground = this.waters.ground(x, z);
    return ground > WATER.level ? ground + DUCKS.flight.floor : WATER.level;
  }

  private runLength(speed: number): number {
    const { brakeFrom, brakeUntil } = DUCKS.touchdown;
    return speed * (brakeFrom + brakeUntil) * 0.5;
  }

  private descent(elapsed: number): number {
    const { DESCENT_LEAD, DESCENT_TIME, DESCENT_CURVE } = DuckFlight;
    const share = THREE.MathUtils.smoothstep(
      elapsed + DESCENT_LEAD,
      0,
      DESCENT_TIME,
    );
    return (1 - share) ** DESCENT_CURVE;
  }

  private runWay(duck: Duck): number {
    const course = Math.atan2(duck.targetX - duck.x, duck.targetZ - duck.z);
    let best = course;
    let bestScore = -Infinity;
    for (let i = 0; i < DuckFlight.RUN_WAYS; i++) {
      const yaw = course + (i / DuckFlight.RUN_WAYS) * Math.PI * 2;
      let score = Math.cos(yaw - course);
      for (const reach of DuckFlight.RUN_CHECKS)
        if (!this.waters.isOpenAhead(duck, yaw, reach)) score -= 1;
      if (score <= bestScore) continue;
      best = yaw;
      bestScore = score;
    }
    return best;
  }

  private advance(duck: Duck, delta: number): void {
    duck.x += Math.sin(duck.yaw) * duck.speed * delta;
    duck.z += Math.cos(duck.yaw) * duck.speed * delta;
  }

  private spread(amount: number): number {
    return (this.random() * 2 - 1) * amount;
  }
}
