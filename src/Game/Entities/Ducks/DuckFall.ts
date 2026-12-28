import * as THREE from 'three';
import { DUCK_STATE, DUCKS } from '../../../Config/ducks';
import { WATER } from '../../../Config/water';
import type { Duck, DuckClips } from '../../../Types/ducks';
import { enterState } from '../../Sim/Behaviour/stateMachine';
import type DuckWaters from './DuckWaters';
import { playDuckClip } from './duckClips';

export default class DuckFall {
  private static readonly DRIFT = 0.25; // left over once it is in the water
  private static readonly FADE = 0.12;
  private static readonly DOUSED_FROM = 0.3; // share of a full plunge

  private readonly waters: DuckWaters;
  private readonly clips: DuckClips;

  public constructor(waters: DuckWaters, clips: DuckClips) {
    this.waters = waters;
    this.clips = clips;
  }

  public start(duck: Duck): void {
    enterState(duck.clock, DUCK_STATE.dying);
    duck.restTime = -1;
    duck.impact = 0;
    duck.react = -1;
    duck.next = null;
    duck.climb = Math.max(0, duck.climb);
    playDuckClip(duck, 'death', DuckFall.FADE);
  }

  public isAshore(duck: Duck): boolean {
    return this.waters.ground(duck.x, duck.z) > WATER.level;
  }

  public isDoused(duck: Duck): boolean {
    return (
      duck.clock.state >= DUCK_STATE.dying &&
      duck.restTime >= 0 &&
      duck.impact > DuckFall.DOUSED_FROM &&
      !this.isAshore(duck)
    );
  }

  public hasSettled(duck: Duck): boolean {
    return (
      duck.restTime >= 0 && duck.clock.elapsed >= this.clips.death.duration
    );
  }

  public update(duck: Duck, delta: number): boolean {
    if (duck.restTime < 0) return this.drop(duck, delta);
    duck.restTime += delta;
    this.settle(duck, delta);
    return false;
  }

  private drop(duck: Duck, delta: number): boolean {
    duck.climb -= DUCKS.gravity * delta;
    duck.y += duck.climb * delta;
    duck.x += Math.sin(duck.yaw) * duck.speed * delta;
    duck.z += Math.cos(duck.yaw) * duck.speed * delta;
    duck.pitch *= Math.max(0, 1 - delta * 4);
    duck.bank *= Math.max(0, 1 - delta * 4);
    const rest = this.restAt(duck);
    if (duck.y > rest) return false;
    duck.y = rest;
    duck.impact = Math.min(1, -duck.climb / DUCKS.plunge.speed);
    duck.climb = 0;
    duck.restTime = 0;
    return true;
  }

  private settle(duck: Duck, delta: number): void {
    const { plunge, bob } = DUCKS;
    const { restTime, phase } = duck;
    if (this.isAshore(duck)) {
      duck.speed = 0;
      duck.y = this.restAt(duck);
      return;
    }
    duck.speed = Math.min(duck.speed, DuckFall.DRIFT * Math.exp(-2 * restTime));
    const x = duck.x + Math.sin(duck.yaw) * duck.speed * delta;
    const z = duck.z + Math.cos(duck.yaw) * duck.speed * delta;
    if (this.waters.isOpen(x, z)) {
      duck.x = x;
      duck.z = z;
    }
    const sway = THREE.MathUtils.smoothstep(restTime, 0.4, 2);
    const depth =
      plunge.depth * duck.impact * Math.exp(-plunge.sink * restTime);
    const wave = bob.rate * restTime + phase;
    duck.y =
      WATER.level -
      depth * Math.sin(plunge.rate * restTime) +
      bob.height * Math.sin(wave) * sway;
    duck.bank = bob.roll * Math.sin(wave * 0.8) * sway;
    duck.pitch = bob.pitch * Math.sin(wave * 0.55 + 1) * sway;
  }

  private restAt(duck: Duck): number {
    return this.isAshore(duck)
      ? this.waters.ground(duck.x, duck.z) + DUCKS.landLift
      : WATER.level;
  }
}
