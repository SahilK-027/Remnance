import * as THREE from 'three';
import { SHIO } from '../../../../Config/shio';
import { WATER } from '../../../../Config/water';
import type { InyoSense, ShioBody, ShioSlope } from '../../../../Types/shio';
import { shortestAngle } from '../../../Utils/angle';
import type HeightField from '../../../World/Terrain/HeightField';
import type ShioNav from './ShioNav';

export default class ShioMotion {
  private static readonly STOPPED = 0.25; // m/s, slower counts as standing
  private static readonly SHARP_FROM = 0.5; // rad off the heading before a turn slows him
  private static readonly SHARP_SPAN = 1.6; // rad over which the slow-down builds
  private static readonly SHARP_MOST = 0.75; // share of speed a sharp turn takes off
  private static readonly STAND_SPIN_DECAY = 10; // 1/s, standing he never turns on the spot
  private static readonly GROUND_EASE = 10; // 1/s, only stepping between land and water
  private static readonly SLOPE_REACH = 0.3; // of his length, ahead and behind, the ground is sampled for his tilt
  private static readonly MAX_TILT = 0.8; // rad
  private static readonly TILT_EASE = 12; // 1/s on land
  private static readonly STUCK_SHARE = 0.25; // of the wanted step, less counts as stuck
  private static readonly FLIP_AFTER = 0.8; // s stuck before he tries the other side round

  private readonly heightField: HeightField;
  private hasFlipped: boolean; // slipped round the other side this time stuck

  public readonly body: ShioBody;
  public readonly nav: ShioNav;

  public constructor(heightField: HeightField, nav: ShioNav) {
    this.heightField = heightField;
    this.nav = nav;
    this.hasFlipped = false;
    this.body = {
      x: 0,
      y: 0,
      z: 0,
      yaw: 0,
      yawRate: 0,
      speed: 0,
      pitch: 0,
      isInWater: false,
      diveDepth: 0,
      diveWanted: 0,
      wantedYaw: 0,
      wantedSpeed: 0,
      headingX: Number.NaN,
      headingZ: Number.NaN,
      stuckTime: 0,
      look: 0,
    };
  }

  public get isStopped(): boolean {
    return this.body.speed < ShioMotion.STOPPED;
  }

  public depth(x: number, z: number): number {
    return WATER.level - this.heightField.getHeight(x, z);
  }

  public yawTo(x: number, z: number): number {
    const body = this.body;
    return shortestAngle(body.yaw, Math.atan2(x - body.x, z - body.z));
  }

  public chase(
    goalX: number,
    goalZ: number,
    speed: number,
    delta: number,
    stopIn?: number,
  ): void {
    this.nav.chase(this.body, goalX, goalZ, speed, delta, stopIn);
  }

  public brake(): void {
    this.body.wantedSpeed = 0;
  }

  public place(x: number, z: number, yaw: number, height: number): void {
    const body = this.body;
    body.x = x;
    body.z = z;
    body.yaw = yaw;
    body.yawRate = 0;
    body.speed = 0;
    body.stuckTime = 0;
    body.wantedYaw = yaw;
    body.wantedSpeed = 0;
    body.headingX = Number.NaN;
    body.headingZ = Number.NaN;
    this.hasFlipped = false;
    this.nav.reset();
    this.nav.region = this.nav.regionAt(x, z);
    const bed = this.heightField.getHeight(x, z);
    body.isInWater = WATER.level - bed > SHIO.swimDepth;
    body.y = body.isInWater
      ? WATER.level - SHIO.surfaceSink - height * 0.5
      : bed;
  }

  public update(delta: number, inyo: InyoSense): void {
    const body = this.body;
    if (Number.isNaN(body.headingX)) {
      body.headingX = Math.sin(body.wantedYaw);
      body.headingZ = Math.cos(body.wantedYaw);
    } else {
      const share = 1 - Math.exp(-delta / SHIO.headingSmooth);
      body.headingX += (Math.sin(body.wantedYaw) - body.headingX) * share;
      body.headingZ += (Math.cos(body.wantedYaw) - body.headingZ) * share;
    }
    const goal =
      body.headingX ** 2 + body.headingZ ** 2 > 1e-6
        ? Math.atan2(body.headingX, body.headingZ)
        : body.wantedYaw;
    const offYaw = shortestAngle(body.yaw, goal);
    if (body.wantedSpeed > 0 || !this.isStopped) {
      const wantedRate = THREE.MathUtils.clamp(
        offYaw * SHIO.turnGain,
        -SHIO.turnRate,
        SHIO.turnRate,
      );
      const step = SHIO.turnAccel * delta;
      body.yawRate += THREE.MathUtils.clamp(
        wantedRate - body.yawRate,
        -step,
        step,
      );
    } else body.yawRate *= Math.exp(-delta * ShioMotion.STAND_SPIN_DECAY);
    body.yaw += body.yawRate * delta;

    let target = body.wantedSpeed;
    if (target > 0)
      target *=
        1 -
        THREE.MathUtils.clamp(
          (Math.abs(offYaw) - ShioMotion.SHARP_FROM) / ShioMotion.SHARP_SPAN,
          0,
          ShioMotion.SHARP_MOST,
        );
    const step =
      (target > body.speed ? SHIO.acceleration : SHIO.deceleration) * delta;
    body.speed += THREE.MathUtils.clamp(target - body.speed, -step, step);

    const lastX = body.x;
    const lastZ = body.z;
    this.nav.move(
      body,
      Math.sin(body.yaw) * body.speed * delta,
      Math.cos(body.yaw) * body.speed * delta,
    );
    const awayX = body.x - inyo.x;
    const awayZ = body.z - inyo.z;
    const awaySq = awayX * awayX + awayZ * awayZ;
    if (awaySq < SHIO.minGap ** 2 && awaySq > 1e-6) {
      const push = SHIO.minGap / Math.sqrt(awaySq);
      const nextX = inyo.x + awayX * push;
      const nextZ = inyo.z + awayZ * push;
      if (this.nav.canStep(body, nextX, nextZ)) {
        body.x = nextX;
        body.z = nextZ;
      }
    }
    const wanted = body.wantedSpeed * delta;
    const moved = Math.hypot(body.x - lastX, body.z - lastZ);
    body.stuckTime =
      wanted > 0.01 && moved < wanted * ShioMotion.STUCK_SHARE
        ? body.stuckTime + delta
        : Math.max(0, body.stuckTime - delta * 2);
    if (body.stuckTime > ShioMotion.FLIP_AFTER && !this.hasFlipped) {
      this.hasFlipped = true;
      this.nav.flipSide();
    } else if (body.stuckTime === 0) this.hasFlipped = false;
  }

  public keepOff(x: number, z: number, delta: number): void {
    const body = this.body;
    const { dropGap, backOff } = SHIO.hunt;
    const awayX = body.x - x;
    const awayZ = body.z - z;
    const away = Math.hypot(awayX, awayZ);
    if (away >= dropGap) return;
    const directionX = away > 1e-3 ? awayX / away : -Math.sin(body.yaw);
    const directionZ = away > 1e-3 ? awayZ / away : -Math.cos(body.yaw);
    const push = Math.min(dropGap - away, backOff * delta);
    const nextX = body.x + directionX * push;
    const nextZ = body.z + directionZ * push;
    if (!this.nav.canStep(body, nextX, nextZ)) return;
    body.x = nextX;
    body.z = nextZ;
  }

  public ground(
    delta: number,
    height: number,
    slope: ShioSlope = SHIO.dive,
  ): void {
    const body = this.body;
    const dive = SHIO.dive;
    const field = this.heightField;
    const bed = field.getHeight(body.x, body.z);
    const wasInWater = body.isInWater;
    body.isInWater = WATER.level - bed > SHIO.swimDepth;
    if (!body.isInWater) body.diveWanted = 0;
    const rate = Math.min(
      slope.rate,
      Math.max(body.speed, dive.minSpeed) * Math.tan(slope.angle),
    );
    const before = body.diveDepth;
    body.diveDepth += THREE.MathUtils.clamp(
      body.diveWanted - body.diveDepth,
      -rate * delta,
      rate * delta,
    );
    const rising = (before - body.diveDepth) / delta;
    let pitchWanted = -Math.atan2(rising, Math.max(body.speed, dive.minSpeed));
    let pitchEase = dive.pitchEase;
    const half = SHIO.length * ShioMotion.SLOPE_REACH;
    const aheadX = Math.sin(body.yaw) * half;
    const aheadZ = Math.cos(body.yaw) * half;
    const front = field.getHeight(body.x + aheadX, body.z + aheadZ);
    const back = field.getHeight(body.x - aheadX, body.z - aheadZ);
    if (!body.isInWater) {
      const rise = front - back;
      pitchEase = ShioMotion.TILT_EASE;
      pitchWanted = THREE.MathUtils.clamp(
        -Math.atan2(rise, half * 2),
        -ShioMotion.MAX_TILT,
        ShioMotion.MAX_TILT,
      );
    }
    body.pitch +=
      (pitchWanted - body.pitch) * (1 - Math.exp(-delta * pitchEase));
    const target = body.isInWater
      ? Math.max(
          bed,
          WATER.level - SHIO.surfaceSink - body.diveDepth - height * 0.5,
        )
      : bed;
    const drop = Math.sin(body.pitch) * half;
    const floor = Math.max(bed, front + drop, back - drop);
    if (!body.isInWater && !wasInWater) body.y = floor;
    else
      body.y = Math.max(
        floor,
        body.y +
          (target - body.y) * (1 - Math.exp(-delta * ShioMotion.GROUND_EASE)),
      );
  }
}
