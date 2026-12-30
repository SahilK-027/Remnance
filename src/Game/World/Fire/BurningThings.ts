import * as THREE from 'three';
import { FIRE } from '../../../Config/fire';
import type {
  BurningThingsEvents,
  FlameVisit,
  ThingFlame,
  WildFireSetup,
} from '../../../Types/fire';
import EventEmitter from '../../Core/EventEmitter';
import type BurnableThing from './BurnableThing';
import type FlameCards from './FlameCards';

interface ThingFire {
  readonly thing: BurnableThing;
  readonly start: THREE.Vector3;
  readonly flames: readonly ThingFlame[];
  readonly links: number;
  age: number;
  sincePaint: number;
  hasSpread: boolean;
}

export default class BurningThings {
  private static readonly PAINT_STEP = 1 / 15;
  private static readonly LIFT = 0.06; // keeps a line between two things off the floor both stand on
  private static readonly GRASS_GAP = 1.6; // grass this near a burning thing was lit by it and lights no other thing
  private static readonly NEAR_FLAME = 0.45;
  private static readonly BELOW_FLAME = 1.2; // how far under a flame Inyo's feet still burn
  private static readonly ABOVE_FLAME = 0.5;

  private readonly setup: WildFireSetup;
  private readonly fires: ThingFire[];
  private readonly from: THREE.Vector3;
  private readonly to: THREE.Vector3;
  private readonly closest: THREE.Vector3;

  public readonly events: EventEmitter<BurningThingsEvents>;

  public constructor(setup: WildFireSetup) {
    this.setup = setup;
    this.fires = [];
    this.from = new THREE.Vector3();
    this.to = new THREE.Vector3();
    this.closest = new THREE.Vector3();
    this.events = new EventEmitter();
  }

  public get isBurning(): boolean {
    return this.fires.some((fire) => BurningThings.isAlight(fire));
  }

  public get first(): THREE.Vector3 | null {
    return (
      this.fires.find((fire) => BurningThings.isAlight(fire))?.start ?? null
    );
  }

  public strike(point: THREE.Vector3, normal: THREE.Vector3): number {
    const { arrowReach, links } = FIRE.things;
    const from = this.from
      .copy(point)
      .addScaledVector(normal, BurningThings.LIFT);
    let nearest = Infinity;
    let target: BurnableThing | null = null;
    let targetDistance: number = arrowReach;
    for (const thing of this.setup.things()) {
      if (!thing.isNear(point, arrowReach)) continue;
      const distance = thing.closestTo(point, this.closest);
      if (this.setup.isWalled(from, this.closest)) continue;
      nearest = Math.min(nearest, distance);
      if (thing.isBurnt || distance > targetDistance) continue;
      target = thing;
      targetDistance = distance;
    }
    if (target) this.ignite(target, point, links);
    return nearest;
  }

  public sweep(from: THREE.Vector3, to: THREE.Vector3): boolean {
    const crossed = this.setup
      .things()
      .filter(
        (thing) => !thing.isBurnt && thing.crossing(from, to, this.closest),
      );
    for (const thing of crossed) {
      thing.crossing(from, to, this.closest);
      this.ignite(thing, this.closest, FIRE.things.links);
    }
    return crossed.length > 0;
  }

  public catchFromGrass(x: number, y: number, z: number): void {
    const { grassReach, links } = FIRE.things;
    const point = this.from.set(x, y + BurningThings.LIFT, z);
    const isOwn = this.fires.some(
      (fire) =>
        BurningThings.isAlight(fire) &&
        fire.thing.isNear(point, BurningThings.GRASS_GAP),
    );
    if (isOwn) return;
    for (const thing of this.setup.things()) {
      if (thing.isBurnt || !thing.isNear(point, grassReach)) continue;
      if (this.isFull) return;
      if (thing.closestTo(point, this.closest) > grassReach) continue;
      if (this.setup.isWalled(point, this.closest)) continue;
      this.ignite(thing, this.closest, links - 1);
    }
  }

  public isInFire({ x, y, z }: THREE.Vector3Like): boolean {
    return this.fires.some((fire) =>
      fire.flames.some(
        (flame) =>
          Math.hypot(flame.point.x - x, flame.point.z - z) <
            BurningThings.NEAR_FLAME &&
          y > flame.point.y - BurningThings.BELOW_FLAME &&
          y < flame.point.y + BurningThings.ABOVE_FLAME &&
          BurningThings.heatOf(fire, flame) > FIRE.player.heat,
      ),
    );
  }

  public forEachFlame(visit: FlameVisit): void {
    for (const fire of this.fires)
      if (BurningThings.isAlight(fire))
        visit(fire.start.x, fire.thing.lowest, fire.start.z);
  }

  public putOut(): void {
    this.fires.length = 0;
  }

  public addFlames(cards: FlameCards): void {
    for (const { thing, flames, age, ...fire } of this.fires) {
      const { burnTime, flameSize, smokeSize } = thing.look;
      flames.forEach((flame, index) => {
        const { seed, delay } = flame;
        const { x, y, z } = flame.point;
        const heat = BurningThings.heatOf({ thing, age, ...fire }, flame);
        const size = THREE.MathUtils.lerp(flameSize[0], flameSize[1], seed);
        cards.addFlame(x, y, z, size, seed, heat);
        cards.addEmber(x, y + size * 0.4, z, seed, age, heat);
        if (index % 3 !== 0) return;
        cards.add('glow', x, y + size * 0.4, z, size * 1.7, seed, heat);
        cards.addSmoke(
          x,
          y + size * 0.8,
          z,
          seed,
          age - delay,
          smokeSize,
          1,
          burnTime * 0.9 - delay,
        );
      });
    }
  }

  public update(
    delta: number,
    wetRate: number,
    onSpread: (flames: readonly ThingFlame[]) => void,
  ): void {
    for (const fire of [...this.fires]) {
      const { thing } = fire;
      const { burnTime } = thing.look;
      const wasAlight = BurningThings.isAlight(fire);
      fire.age += wasAlight && !thing.isRoofed ? delta * wetRate : delta;
      fire.sincePaint += delta;
      if (wasAlight && fire.sincePaint > BurningThings.PAINT_STEP) {
        fire.sincePaint = 0;
        thing.char(fire.start, fire.age);
      }
      if (wasAlight && !BurningThings.isAlight(fire)) thing.blacken();
      if (!fire.hasSpread && fire.age > this.spreadTime(fire)) {
        fire.hasSpread = true;
        this.spread(fire);
        if (!thing.isRoofed) onSpread(fire.flames);
      }
      if (fire.age > burnTime + FIRE.flames.smokeTime)
        this.fires.splice(this.fires.indexOf(fire), 1);
    }
  }

  public destroy(): void {
    this.events.destroy();
  }

  private get isFull(): boolean {
    const alight = this.fires.filter((fire) => BurningThings.isAlight(fire));
    return alight.length >= FIRE.things.maxBurning;
  }

  private spreadTime({ thing }: ThingFire): number {
    return Math.min(FIRE.things.spreadAfter, thing.look.burnTime * 0.5);
  }

  private ignite(
    thing: BurnableThing,
    start: THREE.Vector3,
    links: number,
  ): void {
    thing.isBurnt = true;
    this.fires.push({
      thing,
      start: start.clone(),
      flames: thing.flamesFrom(start),
      links,
      age: 0,
      sincePaint: 0,
      hasSpread: false,
    });
    this.events.emit('burnt', thing);
  }

  private spread({ thing, links }: ThingFire): void {
    if (links <= 0) return;
    const { reach } = FIRE.things;
    for (const other of this.setup.things()) {
      if (other.isBurnt || !thing.isBeside(other, reach)) continue;
      if (this.isFull) return;
      if (!this.findGap(thing, other, reach)) continue;
      this.to.y -= BurningThings.LIFT;
      this.ignite(other, this.to, links - 1);
    }
  }

  private findGap(
    thing: BurnableThing,
    other: BurnableThing,
    reach: number,
  ): boolean {
    let nearest = reach;
    let isFound = false;
    for (const point of thing.samples) {
      if (!other.isNear(point, nearest)) continue;
      const distance = other.closestTo(point, this.closest);
      if (distance >= nearest) continue;
      nearest = distance;
      isFound = true;
      this.from.copy(point);
      this.to.copy(this.closest);
    }
    if (!isFound) return false;
    this.from.y += BurningThings.LIFT;
    this.to.y += BurningThings.LIFT;
    return !this.setup.isWalled(this.from, this.to);
  }

  private static isAlight({ thing, age }: ThingFire): boolean {
    return age < thing.look.burnTime;
  }

  private static heatOf(
    { thing, age }: Pick<ThingFire, 'thing' | 'age'>,
    { delay, seed }: ThingFlame,
  ): number {
    const { burnTime } = thing.look;
    const { smoothstep } = THREE.MathUtils;
    const end = burnTime * (0.85 + 0.15 * seed);
    return (
      smoothstep(age, delay, delay + 0.5) *
      (1 - smoothstep(age, end - burnTime * 0.25, end))
    );
  }
}
