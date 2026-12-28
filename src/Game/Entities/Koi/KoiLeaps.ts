import * as THREE from 'three';
import { KOI, KOI_STATE } from '../../../Config/koi';
import { WATER } from '../../../Config/water';
import type { Fish, KoiLeapsSetup, KoiSchool } from '../../../Types/koi';
import type { PlacementSet } from '../../../Types/placement';
import { rollRange } from '../../Utils/random';
import type HeightField from '../../World/Terrain/HeightField';
import type WaterFoam from '../../World/Water/WaterFoam';

export default class KoiLeaps {
  private static readonly GRAVITY = 9.8;
  private static readonly TRIES = 8;
  private static readonly DIVE_RATE = 2.2;
  private static readonly ROLL_RATE = 12;
  private static readonly LEVEL_RATE = 1.6; // per s, how fast it comes level again

  private readonly fish: readonly Fish[];
  private readonly schools: readonly KoiSchool[];
  private readonly heightField: HeightField;
  private readonly lilies: PlacementSet;
  private readonly foam: WaterFoam | null;
  private readonly restY: KoiLeapsSetup['restY'];
  private readonly events: KoiLeapsSetup['events'];
  private wait: number;

  public constructor(setup: KoiLeapsSetup) {
    this.fish = setup.fish;
    this.schools = setup.schools;
    this.heightField = setup.heightField;
    this.lilies = setup.lilies;
    this.foam = setup.foam;
    this.restY = setup.restY;
    this.events = setup.events;
    this.wait = rollRange(KOI.leap.gap);
  }

  public startNear(feet: THREE.Vector3): boolean {
    const near = this.schools
      .filter((school) => school.isActive)
      .flatMap((school) => school.fish)
      .flatMap((index) => this.fish[index] ?? [])
      .filter((fish) => KoiLeaps.canStart(fish, feet));
    for (let i = 0; i < KoiLeaps.TRIES && near.length > 0; i++) {
      const [fish] = near.splice(Math.floor(Math.random() * near.length), 1);
      if (!fish || !this.hasRoom(fish)) continue;
      fish.leapTime = 0;
      fish.startY = fish.position.y;
      return true;
    }
    return false;
  }

  public move(fish: Fish, delta: number, elapsed: number): void {
    const { rise, air, dive, length, roll } = KOI.leap;
    const { position } = fish;
    const before = fish.leapTime;
    fish.leapTime += delta;
    const time = fish.leapTime;
    const fastest = length / air;
    const ramp = THREE.MathUtils.smoothstep(time, 0, rise);
    const ease = THREE.MathUtils.smoothstep(time - rise - air, 0, dive);
    const speed =
      THREE.MathUtils.lerp(KOI.swimSpeed * fish.pace, fastest, ramp) +
      (KOI.swimSpeed * fish.pace - fastest) * ease;
    position.x += Math.sin(fish.yaw) * speed * delta;
    position.z += Math.cos(fish.yaw) * speed * delta;
    fish.stroke = (fish.stroke + KOI.leap.stroke * delta) % (Math.PI * 2);
    fish.sway = THREE.MathUtils.lerp(KOI.leap.sway, 1, ease);
    fish.bend *= Math.max(0, 1 - delta * KOI.bend.rate);

    if (time < rise) this.riseUp(fish, time / rise, speed);
    else if (time < rise + air) this.fly(fish, time - rise, speed);
    else this.diveIn(fish, time - rise - air, elapsed);
    const inAir = THREE.MathUtils.clamp((time - rise) / air, 0, 1);
    fish.roll = THREE.MathUtils.damp(
      fish.roll,
      Math.sin(inAir * Math.PI) * roll,
      KoiLeaps.ROLL_RATE,
      delta,
    );

    const isAt = (mark: number): boolean => mark > before && mark <= time;
    if (isAt(rise)) this.splash(fish, KOI.leap.exit, 'leapt');
    for (const drip of KOI.leap.drips) if (isAt(rise + drip)) this.drip(fish);
    if (isAt(rise + air)) this.splash(fish, KOI.leap.entry, 'splashed');
    if (time < rise + air + dive) return;
    KoiLeaps.stop(fish);
  }

  public splashDown(fish: Fish): void {
    this.splash(fish, KOI.leap.entry, 'splashed');
  }

  public static stop(fish: Fish): void {
    fish.leapTime = -1;
    fish.pitch = 0;
    fish.roll = 0;
  }

  public update(delta: number, feet: THREE.Vector3): void {
    this.wait -= delta;
    if (this.wait > 0) return;
    this.wait = rollRange(KOI.leap.gap);
    this.startNear(feet);
  }

  private riseUp(fish: Fish, share: number, speed: number): void {
    const depth = Math.max(0.1, WATER.level - fish.startY);
    const leave = (KoiLeaps.GRAVITY * KOI.leap.air) / 2;
    const curve = Math.max(1, (leave * KOI.leap.rise) / depth);
    fish.position.y = WATER.level - depth * (1 - share ** curve);
    const climb = (depth * curve * share ** (curve - 1)) / KOI.leap.rise;
    fish.pitch = Math.atan2(climb, speed);
  }

  private fly(fish: Fish, time: number, speed: number): void {
    const { GRAVITY } = KoiLeaps;
    const up = (GRAVITY * KOI.leap.air) / 2;
    fish.position.y = WATER.level + up * time - (GRAVITY * time * time) / 2;
    fish.pitch = Math.atan2(up - GRAVITY * time, speed);
  }

  private diveIn(fish: Fish, time: number, elapsed: number): void {
    const { air, dive, length } = KOI.leap;
    const restY = this.restY(fish, elapsed);
    const sunk = 1 - Math.exp(-KoiLeaps.DIVE_RATE * time);
    const settled = THREE.MathUtils.smoothstep(time, 0, dive);
    fish.position.y = THREE.MathUtils.lerp(
      WATER.level + (restY - WATER.level) * sunk,
      restY,
      settled,
    );
    const steepest = Math.atan2((KoiLeaps.GRAVITY * air) / 2, length / air);
    fish.pitch =
      -steepest * Math.exp(-KoiLeaps.LEVEL_RATE * time) * (1 - settled);
  }

  private hasRoom(fish: Fish): boolean {
    const { x, z } = fish.position;
    for (const reach of KOI.leap.room) {
      const aheadX = x + Math.sin(fish.yaw) * reach;
      const aheadZ = z + Math.cos(fish.yaw) * reach;
      const bed = this.heightField.getHeight(aheadX, aheadZ);
      if (WATER.level - bed < KOI.leap.minDepth) return false;
      if (this.isUnderLily(aheadX, aheadZ)) return false;
    }
    return true;
  }

  private isUnderLily(x: number, z: number): boolean {
    const { fieldCount, types } = this.lilies;
    const { lilyGap } = KOI.leap;
    return types.some((rows) => {
      for (let i = 0; i < rows.length; i += fieldCount)
        if (
          Math.abs((rows[i] ?? 0) - x) < lilyGap &&
          Math.abs((rows[i + 1] ?? 0) - z) < lilyGap
        )
          return true;
      return false;
    });
  }

  private splash(
    { position, yaw }: Fish,
    { size, crown, drops, carry }: (typeof KOI.leap)['exit' | 'entry'],
    event: 'leapt' | 'splashed',
  ): void {
    this.foam?.splash(position.x, position.z, size, {
      crown,
      drops,
      carryX: Math.sin(yaw) * carry,
      carryZ: Math.cos(yaw) * carry,
    });
    this.events.emit(event, position);
  }

  private drip({ position, yaw }: Fish): void {
    const { drops, carry } = KOI.leap.drip;
    this.foam?.throwDrops({
      ...drops,
      x: position.x,
      y: position.y,
      z: position.z,
      carryX: Math.sin(yaw) * carry,
      carryZ: Math.cos(yaw) * carry,
    });
  }

  private static canStart(fish: Fish, feet: THREE.Vector3): boolean {
    if (fish.clock.state !== KOI_STATE.alive || fish.leapTime >= 0)
      return false;
    if (fish.fear > KOI.leap.calm || fish.escapeTime > 0) return false;
    const { x, z } = fish.position;
    const away = Math.hypot(x - feet.x, z - feet.z);
    return away > KOI.leap.nearest && away < KOI.leap.furthest;
  }
}
