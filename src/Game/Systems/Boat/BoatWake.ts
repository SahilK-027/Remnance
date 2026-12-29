import * as THREE from 'three';
import { BOAT } from '../../../Config/boat';
import { WATER_FOAM } from '../../../Config/waterFoam';
import type { BoatWheel } from '../../../Types/boat';
import type { FoamContact } from '../../../Types/waterFoam';
import BowWave from '../../World/Water/BowWave';
import FoamRoads from '../../World/Water/FoamRoads';
import WakeLines from '../../World/Water/WakeLines';
import type WaterFoam from '../../World/Water/WaterFoam';
import WheelSplash from './WheelSplash';

export default class BoatWake {
  private static readonly EASE = 6; // how fast the wake follows a change of speed
  private static readonly AT_REST = 0.3;

  private readonly foam: WaterFoam;
  private readonly wheels: readonly BoatWheel[];
  private readonly contact: FoamContact;
  private readonly lines: readonly {
    readonly ahead: number;
    readonly wake: WakeLines;
  }[];
  private readonly roads: FoamRoads;
  private readonly bowWave: BowWave;
  private readonly splashes: readonly WheelSplash[];
  private share: number; // of full speed, eased
  private pace: number; // speed in the last frame, never negative
  private ending: number; // 1 while the boat slows down or rests, eased

  public constructor(foam: WaterFoam, wheels: readonly BoatWheel[]) {
    const { rest, lines, roads, blades, bowWave } = WATER_FOAM.boat;
    const { radius, slip } = BOAT.wheels;
    this.foam = foam;
    this.wheels = wheels;
    this.contact = foam.addContact(rest);
    this.lines = lines.map(({ ahead, ...look }) => ({
      ahead,
      wake: new WakeLines(foam, look),
    }));
    this.roads = new FoamRoads(foam, {
      ...roads,
      bladeStep: (Math.PI * 2 * radius * BOAT.scale) / blades / slip,
    });
    this.bowWave = new BowWave(foam, bowWave);
    this.splashes = wheels.map((wheel) => new WheelSplash(foam, wheel));
    this.share = 0;
    this.pace = 0;
    this.ending = 0;
  }

  public update(delta: number, boat: THREE.Object3D, speed: number): void {
    const { hullAhead, fullSpeed, roads } = WATER_FOAM.boat;
    const { clamp, smoothstep } = THREE.MathUtils;
    const { x, z } = boat.position;
    const yaw = boat.rotation.y;
    const sin = Math.sin(yaw);
    const cos = Math.cos(yaw);
    const ease = Math.min(1, delta * BoatWake.EASE);
    this.share += (clamp(speed / fullSpeed, -1, 1) - this.share) * ease;
    this.fadeSooner(delta, Math.abs(speed), ease);

    const rims = this.wheels.map(({ rate, radius }) => rate * radius);
    const busiest = Math.max(...rims.map(Math.abs)) / fullSpeed;
    const pace = Math.max(Math.abs(this.share), busiest);
    const middleX = x + sin * hullAhead;
    const middleZ = z + cos * hullAhead;
    const still = 1 - smoothstep(pace, 0.06, 0.35);
    this.contact.set(middleX, middleZ, yaw, still);

    const strength = smoothstep(this.share, 0.08, 0.42);
    for (const { ahead, wake } of this.lines)
      wake.update(delta, x + sin * ahead, z + cos * ahead, yaw, strength);

    const isGoing = smoothstep(this.share, 0.03, 0.2);
    const [left = 0, right = 0] = rims.map(
      (rim) => smoothstep(rim, 0.35, 2.6) * isGoing,
    );
    const { behind } = roads;
    this.roads.update(
      delta,
      x - sin * behind,
      z - cos * behind,
      yaw,
      left,
      right,
    );
    const push = smoothstep(this.share, 0.1, 0.95);
    this.bowWave.update(middleX, middleZ, yaw, push, speed * delta);
    this.throwBowDrops(delta, x, z, yaw, speed);
    for (const splash of this.splashes) splash.update(delta, yaw, speed);
  }

  public destroy(): void {
    this.contact.set(0, 0, 0, 0);
    for (const { wake } of this.lines) wake.destroy();
    this.roads.destroy();
    this.bowWave.destroy();
  }

  private fadeSooner(delta: number, pace: number, ease: number): void {
    const { sooner, slowing } = WATER_FOAM.boat.stop;
    const lost = delta > 0 ? (this.pace - pace) / delta : 0;
    const isEnding = lost > slowing || pace < BoatWake.AT_REST;
    this.pace = pace;
    this.ending += (Number(isEnding) - this.ending) * ease;
    const seconds = sooner * this.ending * delta;
    this.roads.hurry(seconds);
    for (const { wake } of this.lines) wake.hurry(seconds);
  }

  private throwBowDrops(
    delta: number,
    x: number,
    z: number,
    yaw: number,
    speed: number,
  ): void {
    const { from, rate, ahead, side, carry, away, drops } =
      WATER_FOAM.boat.bowDrops;
    if (this.share < from || Math.random() > delta * rate * this.share) return;
    const own = Math.random() < 0.5 ? -1 : 1;
    const sin = Math.sin(yaw);
    const cos = Math.cos(yaw);
    this.foam.throwDrops({
      ...drops,
      x: x + sin * ahead + cos * own * side,
      z: z + cos * ahead - sin * own * side,
      carryX: sin * speed * carry + cos * own * away,
      carryZ: cos * speed * carry - sin * own * away,
    });
  }
}
