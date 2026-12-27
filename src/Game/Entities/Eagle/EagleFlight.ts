import * as THREE from 'three';
import { WATER } from '../../../Config/water';
import type { EagleCourse, EagleFlightConfig } from '../../../Types/eagle';
import { shortestAngle } from '../../Utils/angle';
import type HeightField from '../../World/Terrain/HeightField';

export default class EagleFlight {
  private static readonly LOOKS = 4; // spots checked ahead for rising ground

  private readonly config: EagleFlightConfig;
  private readonly heightField: HeightField;
  private bank: number;
  private bankAim: number; // follows the wanted bank, so a roll starts and ends softly
  private clock: number;
  private heading: number;
  private speed: number;
  private climb: number;

  public readonly position: THREE.Vector3;
  public readonly rotation: THREE.Euler;
  public turnRate: number; // rad/s, to its left above 0

  public constructor(config: EagleFlightConfig, heightField: HeightField) {
    this.config = config;
    this.heightField = heightField;
    this.bank = 0;
    this.bankAim = 0;
    this.clock = 0;
    this.position = new THREE.Vector3();
    this.rotation = new THREE.Euler(0, 0, 0, 'YXZ');
    this.heading = 0;
    this.turnRate = 0;
    this.speed = 0;
    this.climb = 0;
  }

  public place(
    x: number,
    y: number,
    z: number,
    heading: number,
    speed: number,
  ): void {
    this.position.set(x, Math.max(y, this.floorAt(x, z)), z);
    this.heading = heading;
    this.speed = speed;
    this.climb = 0;
    this.bank = 0;
    this.bankAim = 0;
    this.turnRate = 0;
    this.rotation.set(0, heading, 0);
  }

  public update(delta: number, course: EagleCourse): void {
    this.clock += delta;
    this.turn(delta, course.heading);
    this.travel(delta, course);
    this.lean(delta);
  }

  private turn(delta: number, heading: number): void {
    const { gravity, turnGain, maxBank, bankEase } = this.config;
    const wantedRate = shortestAngle(this.heading, heading) * turnGain;
    const bank = THREE.MathUtils.clamp(
      Math.atan((wantedRate * this.speed) / gravity),
      -maxBank,
      maxBank,
    );
    const { damp } = THREE.MathUtils;
    this.bankAim = damp(this.bankAim, bank, bankEase, delta);
    this.bank = damp(this.bank, this.bankAim, bankEase, delta);
    this.turnRate =
      (gravity * Math.tan(this.bank)) / Math.max(this.speed, Number.EPSILON);
    this.heading += this.turnRate * delta;
  }

  private travel(delta: number, course: EagleCourse): void {
    const { speedEase, climbEase } = this.config;
    const { damp } = THREE.MathUtils;
    const { position } = this;
    this.speed = damp(this.speed, course.speed, speedEase, delta);
    const goX = Math.sin(this.heading) * this.speed;
    const goZ = Math.cos(this.heading) * this.speed;
    const leastClimb = this.climbOver(goX, goZ);
    this.climb =
      leastClimb > course.climb
        ? damp(this.climb, leastClimb, climbEase.ground, delta)
        : damp(this.climb, course.climb, climbEase.air, delta);
    position.x += goX * delta;
    position.y += this.climb * delta;
    position.z += goZ * delta;
  }

  private climbOver(goX: number, goZ: number): number {
    const { position } = this;
    const step = this.config.lookAhead / EagleFlight.LOOKS;
    let climb = -Infinity;
    for (let look = 1; look <= EagleFlight.LOOKS; look++) {
      const time = look * step;
      const floor = this.floorAt(
        position.x + goX * time,
        position.z + goZ * time,
      );
      climb = Math.max(climb, (floor - position.y) / time);
    }
    return climb;
  }

  private lean(delta: number): void {
    const { pitchShare, pitchEase, wobble } = this.config;
    const time = this.clock * wobble.rate;
    const sway = Math.sin(time * 1.7) * 0.6 + Math.sin(time * 2.9 + 1) * 0.4;
    const pitch = -Math.atan2(this.climb, this.speed) * pitchShare;
    this.rotation.set(
      THREE.MathUtils.damp(this.rotation.x, pitch, pitchEase, delta),
      this.heading,
      sway * wobble.bank - this.bank,
    );
  }

  private floorAt(x: number, z: number): number {
    return (
      Math.max(this.heightField.getHeight(x, z), WATER.level) +
      this.config.clearance
    );
  }
}
