import * as THREE from 'three';
import { WATER } from '../../../Config/water';
import { WATER_FOAM } from '../../../Config/waterFoam';
import type { BoatWheel } from '../../../Types/boat';
import type { Span } from '../../../Types/waterFoam';
import type WaterFoam from '../../World/Water/WaterFoam';

export default class WheelSplash {
  private static readonly FULL_TURN = Math.PI * 2;
  private static readonly FAINTEST = 0.03; // share of full power that splashes
  private static readonly SOAKS_FROM = 0.2;

  private readonly foam: WaterFoam;
  private readonly wheel: BoatWheel;
  private entries: number | null; // blades that went in so far, null before the first look
  private exits: number;
  private way: number;
  private dipped: number;
  private wetLeft: number;
  private dripIn: number;

  public constructor(foam: WaterFoam, wheel: BoatWheel) {
    this.foam = foam;
    this.wheel = wheel;
    this.entries = null;
    this.exits = 0;
    this.way = 1;
    this.dipped = 0;
    this.wetLeft = 0;
    this.dripIn = 0;
  }

  public update(delta: number, yaw: number, speed: number): void {
    const { blades, fullSpeed } = WATER_FOAM.boat;
    const { FAINTEST, FULL_TURN } = WheelSplash;
    const { clamp, smoothstep } = THREE.MathUtils;
    const { radius, rate, turn, place } = this.wheel;
    const axle = clamp(place.y - WATER.level, 0.02, radius * 0.9);
    const reach = Math.sqrt(radius ** 2 - axle ** 2);
    const low = Math.asin(axle / radius);
    const step = FULL_TURN / blades;
    const way = Math.sign(rate) || 1;
    const power = clamp((Math.abs(rate) * radius) / fullSpeed, 0, 1);
    const entries = Math.floor((turn * way + low) / step);
    const exits = Math.floor((turn * way - low) / step);
    const isFollowing = this.entries !== null && this.way === way;
    const hasEntered = isFollowing && entries !== this.entries;
    const hasLeft = isFollowing && exits !== this.exits;
    this.entries = entries;
    this.exits = exits;
    this.way = way;

    const share = smoothstep(power, 0.02, 0.5);
    if (power > FAINTEST) {
      if (hasEntered) this.enter(yaw, speed, way * reach, share);
      if (hasLeft) this.lift(yaw, speed, way, reach, share);
    }
    this.drip(delta, yaw, power);
  }

  private enter(
    yaw: number,
    speed: number,
    front: number,
    share: number,
  ): void {
    const { entry, patch } = WATER_FOAM.boat;
    const { foam } = this;
    const sin = Math.sin(yaw);
    const cos = Math.cos(yaw);
    const { x, z } = this.wheel.place;
    this.dipped++;
    if (this.dipped % entry.every !== 0) return;
    const ahead = front * 0.95;
    foam.throwDrops({
      ...entry,
      x: x + sin * ahead,
      z: z + cos * ahead,
      count: 2 + entry.count * share,
      scale: 0.65 + 0.35 * share,
      carryX: sin * speed * 0.75,
      carryZ: cos * speed * 0.75,
    });
    const along = front * THREE.MathUtils.randFloat(-1, 0.5);
    foam.churn({
      x: x + sin * along,
      z: z + cos * along,
      radius: WheelSplash.roll(patch.radius) * (0.7 + 0.3 * share),
      width: patch.width,
      life: WheelSplash.roll(patch.life),
    });
  }

  private lift(
    yaw: number,
    speed: number,
    way: number,
    reach: number,
    share: number,
  ): void {
    const { lift } = WATER_FOAM.boat;
    const { place, side } = this.wheel;
    const sin = Math.sin(yaw);
    const cos = Math.cos(yaw);
    const behind = -way * reach * 0.9;
    const back = speed * 0.55 - way * lift.back * share;
    const away = side * 0.28;
    this.foam.throwDrops({
      ...lift,
      x: place.x + sin * behind + cos * side * 0.04,
      z: place.z + cos * behind - sin * side * 0.04,
      count: 2 + lift.count * share,
      scale: 0.55 + 0.45 * share,
      carryX: sin * back + cos * away,
      carryZ: cos * back - sin * away,
    });
  }

  private drip(delta: number, yaw: number, power: number): void {
    const { drip } = WATER_FOAM.boat;
    if (power > WheelSplash.SOAKS_FROM) {
      this.wetLeft = drip.time;
      return;
    }
    if (this.wetLeft <= 0) return;
    this.wetLeft -= delta;
    this.dripIn -= delta;
    if (this.dripIn > 0) return;
    const dried = 1 - this.wetLeft / drip.time;
    this.dripIn =
      drip.every * (1 + dried * 3) * THREE.MathUtils.randFloat(0.6, 1.4);
    const { place, radius } = this.wheel;
    const along = THREE.MathUtils.randFloatSpread(radius * 1.9);
    const x = place.x + Math.sin(yaw) * along;
    const z = place.z + Math.cos(yaw) * along;
    this.foam.throwDrops({
      ...drip.drop,
      x,
      z,
      y: WATER.level + THREE.MathUtils.randFloat(0.1, 0.45),
    });
    this.foam.ring({ ...drip.ring, x, z });
  }

  private static roll([from, to]: Span): number {
    return THREE.MathUtils.randFloat(from, to);
  }
}
