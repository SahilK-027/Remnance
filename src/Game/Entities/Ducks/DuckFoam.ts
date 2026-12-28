import type * as THREE from 'three';
import { DUCK_STATE, DUCKS } from '../../../Config/ducks';
import { WATER } from '../../../Config/water';
import { WATER_FOAM } from '../../../Config/waterFoam';
import type { Duck, DuckPlace } from '../../../Types/ducks';
import type { DropsConfig, SplashSize } from '../../../Types/waterFoam';
import SwimFoam from '../../World/Water/SwimFoam';
import type WaterFoam from '../../World/Water/WaterFoam';

interface Slot {
  readonly calm: SwimFoam;
  readonly fast: SwimFoam;
  duck: Duck | null;
  x: number;
  z: number;
  yaw: number;
  nextTail: number;
  nextKick: number;
}

export default class DuckFoam {
  private static readonly SLOTS = Math.max(
    ...DUCKS.homes.map((home) => home.size),
  );
  private static readonly AFLOAT = 0.05; // over the water it still touches it
  private static readonly FAST = 1; // paddles hard from here

  private readonly foam: WaterFoam;
  private readonly slots: readonly Slot[];

  public constructor(foam: WaterFoam) {
    this.foam = foam;
    this.slots = Array.from({ length: DuckFoam.SLOTS }, () => ({
      calm: new SwimFoam(foam, WATER_FOAM.swim.duck),
      fast: new SwimFoam(foam, WATER_FOAM.swim.duckFast),
      duck: null,
      x: 0,
      z: 0,
      yaw: 0,
      nextTail: 0,
      nextKick: 0,
    }));
  }

  public fallIn(duck: Duck): void {
    const { wet, calm, rings, ring } = DUCKS.foam.fall;
    const look = duck.impact > 0.3 ? wet : calm;
    this.foam.splash(duck.x, duck.z, look.size, {
      crown: look.crown,
      drops: look.drops,
      ...DuckFoam.carry(duck, 0.3),
    });
    for (const delay of rings)
      this.foam.ring({ ...ring, x: duck.x, z: duck.z, delay });
  }

  public update(
    delta: number,
    ducks: readonly Duck[],
    feet: THREE.Vector3,
  ): void {
    for (const slot of this.slots)
      if (slot.duck && !DuckFoam.isNear(slot.duck, feet)) slot.duck = null;
    for (const duck of ducks) {
      if (!DuckFoam.isNear(duck, feet)) continue;
      this.updateMarks(duck, delta);
      if (this.slots.some((slot) => slot.duck === duck)) continue;
      const free = this.slots.find((slot) => !slot.duck);
      if (free) free.duck = duck;
    }
    for (const slot of this.slots) this.updateSlot(slot, delta);
  }

  public destroy(): void {
    for (const { calm, fast } of this.slots) {
      calm.destroy();
      fast.destroy();
    }
  }

  private updateSlot(slot: Slot, delta: number): void {
    const { duck } = slot;
    if (duck) {
      slot.x = duck.x;
      slot.z = duck.z;
      slot.yaw = duck.yaw;
    }
    const { x, z, yaw } = slot;
    const speed = duck?.speed ?? 0;
    const isAfloat = duck !== null && DuckFoam.isAfloat(duck);
    const isFast = isAfloat && speed > DuckFoam.FAST;
    slot.calm.update(delta, {
      x,
      z,
      yaw,
      speed,
      isSwimming: isAfloat && !isFast,
    });
    slot.fast.update(delta, { x, z, yaw, speed, isSwimming: isFast });
    if (!duck || !isAfloat) return;
    slot.nextTail -= delta;
    slot.nextKick -= delta;
    if (isFast) this.kick(slot, duck);
    else if (speed > DUCKS.swim.speed * 0.4) this.trail(slot, duck);
  }

  private trail(slot: Slot, duck: Duck): void {
    const { every, back, ...ring } = DUCKS.foam.tail;
    if (slot.nextTail > 0) return;
    slot.nextTail = every;
    const at = DuckFoam.point(duck, -back);
    this.foam.ring({ ...ring, ...at, yaw: duck.yaw });
  }

  private kick(slot: Slot, duck: Duck): void {
    const { every, back, churn, drops, carry } = DUCKS.foam.kick;
    if (slot.nextKick > 0) return;
    slot.nextKick = every;
    this.foam.churn({ ...churn, ...DuckFoam.point(duck, -back) });
    this.throw(duck, drops, -back * 0.85, 0, carry);
  }

  private updateMarks(duck: Duck, delta: number): void {
    const { state, elapsed } = duck.clock;
    if (state === DUCK_STATE.takeoff && duck.delay > 0) return;
    const pace = state === DUCK_STATE.takeoff ? duck.haste : 1;
    const now = elapsed * pace;
    const before = now - delta * pace;
    const isAt = (mark: number): boolean => mark > before && mark <= now;
    if (state === DUCK_STATE.flap) this.flap(duck, isAt);
    else if (state === DUCK_STATE.takeoff) this.takeOff(duck, isAt);
    else if (state === DUCK_STATE.land) this.land(duck, isAt);
    else if (state === DUCK_STATE.eat) this.eat(duck, isAt);
  }

  private flap(duck: Duck, isAt: (mark: number) => boolean): void {
    const { beats, side, drops, ring, churn, sit } = DUCKS.foam.flap;
    if (beats.some(isAt)) {
      for (const way of [-side, side]) {
        this.throw(duck, drops, 0, way, 0);
        this.foam.ring({ ...ring, ...DuckFoam.point(duck, 0, way) });
      }
      this.foam.churn({ ...churn, ...DuckFoam.point(duck, -0.17) });
    }
    if (isAt(sit.at)) this.splash(duck, sit.size, sit, 0);
  }

  private takeOff(duck: Duck, isAt: (mark: number) => boolean): void {
    const { push, steps, step, carry } = DUCKS.foam.takeoff;
    if (isAt(push.at)) this.splash(duck, push.size, push, carry);
    for (const [i, mark] of steps.entries()) {
      if (!isAt(mark)) continue;
      const side = i % 2 === 0 ? step.side : -step.side;
      const size = step.size - i * step.shrink;
      this.splash(duck, size, step, carry, -step.back, side);
    }
  }

  private land(duck: Duck, isAt: (mark: number) => boolean): void {
    const look = DUCKS.foam.land;
    if (duck.y > WATER.level + 0.3) return;
    if (look.skis.some(isAt))
      for (const side of [-look.side, look.side]) {
        this.foam.churn({
          ...look.churn,
          ...DuckFoam.point(duck, look.ahead, side),
        });
        this.throw(duck, look.drops, look.ahead, side, look.carry * 0.35);
      }
    const { sit } = look;
    if (isAt(sit.at)) this.splash(duck, sit.size, sit, look.carry, 0.11);
    if (look.bows.some(isAt))
      this.foam.ring({
        ...look.bow,
        ...DuckFoam.point(duck, 0.14),
        yaw: duck.yaw + Math.PI,
      });
  }

  private eat(duck: Duck, isAt: (mark: number) => boolean): void {
    const { ahead, dip, nibbles, nibble } = DUCKS.foam.eat;
    const { drips, drops, dropHeight, drip } = DUCKS.foam.eat;
    const at = DuckFoam.point(duck, ahead);
    if (isAt(dip.at)) this.splash(duck, dip.size, dip, 0, ahead);
    if (nibbles.some(isAt)) this.foam.ring({ ...nibble, ...at });
    if (!drips.some(isAt)) return;
    this.foam.throwDrops({ ...drops, ...at, y: WATER.level + dropHeight });
    this.foam.ring({ ...drip, ...at });
  }

  private splash(
    duck: Duck,
    size: number,
    { crown, drops }: SplashSize,
    carry: number,
    ahead = 0,
    side = 0,
  ): void {
    const { x, z } = DuckFoam.point(duck, ahead, side);
    const share = Math.min(1, duck.speed / DUCKS.takeoff.speed);
    this.foam.splash(x, z, size, {
      crown,
      drops,
      carryX: Math.sin(duck.yaw) * carry * share,
      carryZ: Math.cos(duck.yaw) * carry * share,
    });
  }

  private throw(
    duck: Duck,
    drops: DropsConfig,
    ahead: number,
    side: number,
    carry: number,
  ): void {
    this.foam.throwDrops({
      ...drops,
      ...DuckFoam.point(duck, ahead, side),
      ...DuckFoam.carry(duck, carry),
    });
  }

  private static carry(
    { yaw, speed }: Duck,
    share: number,
  ): { readonly carryX: number; readonly carryZ: number } {
    return {
      carryX: Math.sin(yaw) * speed * share,
      carryZ: Math.cos(yaw) * speed * share,
    };
  }

  private static point(duck: Duck, ahead: number, side = 0): DuckPlace {
    const sin = Math.sin(duck.yaw);
    const cos = Math.cos(duck.yaw);
    return {
      x: duck.x + sin * ahead + cos * side,
      z: duck.z + cos * ahead - sin * side,
    };
  }

  private static isAfloat(duck: Duck): boolean {
    const { state } = duck.clock;
    if (state === DUCK_STATE.gone || state === DUCK_STATE.fly) return false;
    if (state >= DUCK_STATE.dying && duck.restTime < 0.35) return false;
    return Math.abs(duck.y - WATER.level) < DuckFoam.AFLOAT;
  }

  private static isNear(duck: Duck, feet: THREE.Vector3): boolean {
    if (!duck.flock.isActive || duck.clock.state === DUCK_STATE.gone)
      return false;
    const { range } = DUCKS.foam;
    return (duck.x - feet.x) ** 2 + (duck.z - feet.z) ** 2 < range * range;
  }
}
