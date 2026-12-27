import * as THREE from 'three';
import type {
  EagleAct,
  EagleBehaviourConfig,
  EagleCourse,
  EagleHome,
  EagleState,
} from '../../../Types/eagle';
import { rollRange } from '../../Utils/random';
import type EagleFlight from './EagleFlight';

export default class EagleBehaviour {
  private static readonly PULL_IN = 1.2; // how sharply it turns back onto its circle
  private static readonly HOLD = 0.6; // per s, how firmly it settles at a height

  private readonly config: EagleBehaviourConfig;
  private readonly flight: EagleFlight;
  private readonly home: EagleHome;
  private readonly pass: { x: number; z: number }; // lowest point of a swoop
  private readonly course: EagleCourse;
  private side: number; // 1 circles to its left, -1 to its right
  private circle: number;
  private top: number;
  private soarTime: number;
  private stateTime: number;
  private callIn: number;
  private beatIn: number;
  private beatLeft: number;

  public state: EagleState;

  public constructor(
    config: EagleBehaviourConfig,
    flight: EagleFlight,
    home: EagleHome,
  ) {
    this.config = config;
    this.flight = flight;
    this.home = home;
    this.pass = { x: home.x, z: home.z };
    this.course = { heading: 0, speed: 0, climb: 0 };
    this.side = Math.random() < 0.5 ? 1 : -1;
    this.circle = rollRange(config.circle);
    this.top = rollRange(config.top);
    this.soarTime = rollRange(config.soarTime);
    this.stateTime = 0;
    this.callIn = rollRange(config.call);
    this.beatIn = rollRange(config.beat);
    this.beatLeft = 0;
    this.state = 'soaring';
  }

  private get height(): number {
    return this.flight.position.y - this.home.y;
  }

  public flyIn(): void {
    const angle = Math.random() * Math.PI * 2;
    this.enter('soaring');
    this.flight.place(
      this.home.x + Math.sin(angle) * this.circle,
      this.home.y + this.top,
      this.home.z + Math.cos(angle) * this.circle,
      angle + (this.side * Math.PI) / 2,
      this.config.motions.soaring.speed,
    );
  }

  public takeAct(delta: number): EagleAct | null {
    this.callIn -= delta;
    if (this.state !== 'soaring' && this.state !== 'gliding') return null;
    this.beatIn -= delta;
    if (this.beatLeft > 0) return null;
    if (this.beatIn <= 0) {
      this.beatIn = rollRange(this.config.beat);
      this.beatLeft = this.config.beatTime;
      return 'beat';
    }
    if (this.callIn > 0) return null;
    this.callIn = rollRange(this.config.call);
    return 'call';
  }

  public update(delta: number): EagleCourse {
    this.stateTime += delta;
    this.beatLeft = Math.max(0, this.beatLeft - delta);
    this.decide();
    this.steer();
    return this.course;
  }

  private decide(): void {
    const { low, middle, swoop } = this.config;
    switch (this.state) {
      case 'soaring':
        if (this.stateTime > this.soarTime) this.leaveCircle();
        break;
      case 'gliding':
        if (this.height < low) this.enter('flapping');
        break;
      case 'flapping':
        if (this.height > middle) this.enter('soaring');
        break;
      case 'swooping':
        if (
          this.distanceTo(this.pass) < swoop.reached ||
          this.stateTime > swoop.time
        ) {
          this.side = -this.side;
          this.enter('flapping');
        }
        break;
    }
  }

  private steer(): void {
    const { motions, beatClimb, swoop } = this.config;
    const { speed, climb } = motions[this.state];
    const { course } = this;
    course.speed = speed;
    const isBeating = this.beatLeft > 0 && this.height < this.top;
    course.climb = isBeating ? beatClimb : climb;
    if (this.state === 'soaring') {
      const rise = (this.top - this.height) * EagleBehaviour.HOLD;
      course.climb = THREE.MathUtils.clamp(rise, -climb, climb);
    }
    if (this.state !== 'swooping') {
      course.heading = this.circleHeading();
      return;
    }
    const { position } = this.flight;
    course.heading = Math.atan2(
      this.pass.x - position.x,
      this.pass.z - position.z,
    );
    course.climb = THREE.MathUtils.clamp(
      (swoop.height - this.height) * EagleBehaviour.HOLD,
      climb,
      0,
    );
  }

  private circleHeading(): number {
    const { position } = this.flight;
    const outX = position.x - this.home.x;
    const outZ = position.z - this.home.z;
    const off = Math.hypot(outX, outZ) / this.circle - 1;
    const inward = THREE.MathUtils.clamp(off * EagleBehaviour.PULL_IN, -1, 1);
    return (
      Math.atan2(outX, outZ) + (this.side * (1 + inward * 0.9) * Math.PI) / 2
    );
  }

  private leaveCircle(): void {
    if (Math.random() < this.config.swoop.chance) this.swoopPast();
    else this.enter('gliding');
  }

  private swoopPast(): void {
    const { home, side } = this;
    const { position } = this.flight;
    const { pass } = this.config.swoop;
    const awayX = home.x - position.x;
    const awayZ = home.z - position.z;
    const distance = Math.hypot(awayX, awayZ) || 1;
    this.pass.x = home.x + (awayZ / distance) * pass * side;
    this.pass.z = home.z - (awayX / distance) * pass * side;
    this.enter('swooping');
  }

  private enter(state: EagleState): void {
    if (state === 'soaring') {
      this.circle = rollRange(this.config.circle);
      this.top = rollRange(this.config.top);
      this.soarTime = rollRange(this.config.soarTime);
    }
    this.state = state;
    this.stateTime = 0;
    this.beatLeft = 0;
  }

  private distanceTo(point: {
    readonly x: number;
    readonly z: number;
  }): number {
    const { position } = this.flight;
    return Math.hypot(position.x - point.x, position.z - point.z);
  }
}
