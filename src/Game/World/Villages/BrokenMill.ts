import * as THREE from 'three';
import { VILLAGES } from '../../../Config/villages';
import type { BrokenMillEvents } from '../../../Types/villages';
import type { WindState } from '../../../Types/wind';
import EventEmitter from '../../Core/EventEmitter';
import { signedNoise } from '../../Utils/noise';
import { randomBetween } from '../../Utils/random';
import Spring from '../../Utils/Spring';

type MillState = 'rocking' | 'pushed' | 'stuck';

export default class BrokenMill {
  private static readonly CAP = 'cap_';
  private static readonly SAILS = 'sails_';
  private static readonly UP = new THREE.Vector3(0, 1, 0);
  private static readonly AXLE = new THREE.Vector3(0, 0, 1);
  private static readonly SEED_ROCK = 6.3;
  private static readonly SEED_JERK = 2.9;
  private static readonly SEED_SHIVER = 8.7;

  private readonly head: THREE.Group;
  private readonly axle: THREE.Group;
  private readonly headRest: THREE.Quaternion;
  private readonly axleRest: THREE.Quaternion;
  private readonly turn: THREE.Quaternion;
  private readonly hub: THREE.Vector3;
  private readonly spring: Spring;
  private state: MillState;
  private clock: number;
  private wait: number;
  private goal: number;
  private furthest: number; // where this push will jam

  public readonly events: EventEmitter<BrokenMillEvents>;

  public constructor(root: THREE.Object3D) {
    const { mill } = VILLAGES;
    this.head = new THREE.Group();
    this.axle = new THREE.Group();
    this.setParts(root);
    this.headRest = this.head.quaternion.clone();
    this.axleRest = this.axle.quaternion.clone();
    this.turn = new THREE.Quaternion();
    this.hub = this.axle.getWorldPosition(new THREE.Vector3());
    this.spring = new Spring(mill.spring.stiffness, mill.spring.damping);
    this.state = 'rocking';
    this.clock = 0;
    this.wait = mill.rest.from;
    this.goal = 0;
    this.furthest = 0;
    this.events = new EventEmitter();
  }

  public get angle(): number {
    return this.spring.value;
  }

  public push(): void {
    if (this.state !== 'rocking') return;
    const { push, creak } = VILLAGES.mill;
    this.state = 'pushed';
    this.furthest = randomBetween(push.from, push.to);
    this.creak(creak.push);
  }

  public update(delta: number, wind: WindState): void {
    const { mill } = VILLAGES;
    this.clock += delta;
    this.wait -= delta;
    const force = THREE.MathUtils.smoothstep(
      wind.speed,
      mill.wind.light,
      mill.wind.strong,
    );
    switch (this.state) {
      case 'rocking':
        this.rock(wind.speed, force);
        break;
      case 'pushed':
        this.give(delta, force);
        break;
      case 'stuck':
        if (this.wait <= 0) this.slip();
        break;
    }
    this.spring.update(this.goal, delta);
    const shudder =
      this.state === 'stuck' ? this.shake(mill.shudder.rate, 0) : 0;
    this.pose(
      this.spring.value + shudder * mill.shudder.angle,
      this.shake(mill.shiver.rate, 1) * mill.shiver.angle * force,
    );
  }

  public destroy(): void {
    this.events.destroy();
  }

  private rock(speed: number, force: number): void {
    const { rock } = VILLAGES.mill;
    const sway = signedNoise(this.clock * rock.rate, BrokenMill.SEED_ROCK);
    this.goal = sway * rock.angle * Math.min(1, speed / rock.fullAt);
    if (force >= 1 && this.wait <= 0) this.push();
  }

  private give(delta: number, force: number): void {
    const { push, hold } = VILLAGES.mill;
    const jerk =
      1 + signedNoise(this.clock * push.jerkRate, BrokenMill.SEED_JERK);
    this.goal = Math.min(
      this.furthest,
      this.goal + push.speed * jerk * Math.max(force, push.least) * delta,
    );
    if (this.goal < this.furthest) return;
    this.state = 'stuck';
    this.wait = randomBetween(hold.from, hold.to);
  }

  private slip(): void {
    const { rest, creak } = VILLAGES.mill;
    this.state = 'rocking';
    this.wait = randomBetween(rest.from, rest.to);
    this.creak(creak.slip);
  }

  private creak(volume: number): void {
    this.events.emit('creaked', { point: this.hub, volume });
  }

  private shake(rate: number, offset: number): number {
    return signedNoise(this.clock * rate, BrokenMill.SEED_SHIVER + offset);
  }

  private pose(sails: number, cap: number): void {
    const { head, axle, turn } = this;
    head.quaternion
      .copy(this.headRest)
      .multiply(turn.setFromAxisAngle(BrokenMill.UP, cap));
    axle.quaternion
      .copy(this.axleRest)
      .multiply(turn.setFromAxisAngle(BrokenMill.AXLE, sails));
  }

  private setParts(root: THREE.Object3D): void {
    const named = (start: string): readonly THREE.Object3D[] =>
      root.children.filter(({ name }) => name.startsWith(start));
    const caps = named(BrokenMill.CAP);
    const sails = named(BrokenMill.SAILS);
    const [cap] = caps;
    const [sail] = sails;
    if (!cap || !sail) throw new Error('The windmill needs its cap and sails');
    const { head, axle } = this;
    head.name = 'BrokenMill';
    head.position.copy(cap.position);
    head.quaternion.copy(cap.quaternion);
    axle.position.copy(sail.position);
    axle.quaternion.copy(sail.quaternion);
    root.add(head, axle);
    root.updateWorldMatrix(true, true);
    for (const part of caps) head.attach(part);
    for (const part of sails) axle.attach(part);
    head.attach(axle);
  }
}
