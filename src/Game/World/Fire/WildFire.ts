import * as THREE from 'three';
import { FIRE } from '../../../Config/fire';
import type {
  FireAir,
  FireDanger,
  PlantSpot,
  ThingFlame,
  WildFireSetup,
} from '../../../Types/fire';
import BurningPlants from './BurningPlants';
import BurningThings from './BurningThings';
import type BurnMap from './BurnMap';
import FlameCards from './FlameCards';
import type Scorches from './Scorches';

export default class WildFire {
  private static readonly WIDEST_CROWN = 8; // past any leaves an arrow could fly through
  private static readonly DANGER_HEIGHT = 4; // above or below, a fire past this frightens no one
  private static readonly SAME_TREE = 0.01; // no two trees stand this close
  private static readonly TOUCHING = 0.1; // a thing this near took the arrow, not the building behind it

  private readonly setup: WildFireSetup;
  private readonly map: BurnMap;
  private readonly scorches: Scorches;
  private readonly trees: BurningPlants;
  private readonly bushes: BurningPlants;
  private readonly nearTrees: PlantSpot[]; // trees and bushes the present fire could reach
  private readonly nearBushes: PlantSpot[];
  private readonly closest: THREE.Vector3;
  private isDamp: boolean; // rain, falling snow or snow on the ground

  public readonly flames: FlameCards;
  public readonly things: BurningThings;

  public constructor(map: BurnMap, scorches: Scorches, setup: WildFireSetup) {
    this.setup = setup;
    this.map = map;
    this.scorches = scorches;
    this.things = new BurningThings(setup);
    this.trees = new BurningPlants(FIRE.trees);
    this.bushes = new BurningPlants(FIRE.bushes);
    this.nearTrees = [];
    this.nearBushes = [];
    this.closest = new THREE.Vector3();
    this.isDamp = false;
    this.flames = new FlameCards(setup.noise);
  }

  public get isBurning(): boolean {
    return (
      this.map.isBurning ||
      this.trees.isBurning ||
      this.bushes.isBurning ||
      this.things.isBurning ||
      this.scorches.isBurning
    );
  }

  public get center(): THREE.Vector3 {
    const plant = this.trees.first ?? this.bushes.first;
    const spot = this.things.first ?? this.scorches.first;
    if (this.map.isBurning) return this.map.center;
    if (plant) this.map.center.set(plant.x, plant.ground, plant.z);
    else if (spot) this.map.center.copy(spot);
    return this.map.center;
  }

  public ignite(point: THREE.Vector3, normal: THREE.Vector3): void {
    const { ground } = this.setup;
    const { reach, wetReach, heightReach } = FIRE.ground;
    const { x, y, z } = point;
    if (!this.isBurning) this.flames.setOrigin(point);
    const thingDistance = this.things.strike(point, normal);
    if (
      thingDistance > WildFire.TOUCHING &&
      this.setup.isBuilding(point, normal)
    )
      this.scorches.ignite(point, normal);
    this.findNearby(x, z, reach);
    const trunk = this.nearTrees.find(
      (tree) =>
        Math.hypot(tree.x - x, tree.z - z) < FIRE.trees.catchReach &&
        WildFire.isLevelWith(tree, y),
    );
    if (trunk) this.trees.ignite(trunk);
    for (const bush of this.nearBushes)
      if (WildFire.isLevelWith(bush, y)) this.catchBush(bush, x, z);
    if (Math.abs(y - ground.height(x, z)) > heightReach) return;
    this.map.ignite(x, z, this.isDamp ? wetReach : reach, ground, 1);
  }

  public igniteTree(x: number, z: number): void {
    this.setup.forEachTree(x, z, WildFire.SAME_TREE, (tree) => {
      this.lightTree(tree);
    });
  }

  public igniteCrown(point: THREE.Vector3): void {
    const inReach: PlantSpot[] = [];
    this.setup.forEachTree(point.x, point.z, 6, (tree) => {
      const distance = Math.hypot(
        tree.x + tree.leanX - point.x,
        tree.z + tree.leanZ - point.z,
      );
      if (distance > tree.radius) return;
      if (point.y > tree.ground + tree.height + 1) return;
      inReach.push(tree);
    });
    const nearest = WildFire.nearest(point, inReach);
    if (nearest) this.lightTree(nearest);
  }

  public sweep(from: THREE.Vector3, to: THREE.Vector3): void {
    const wasBurning = this.isBurning;
    if (this.things.sweep(from, to) && !wasBurning) this.flames.setOrigin(to);
    const x = (from.x + to.x) / 2;
    const z = (from.z + to.z) / 2;
    const reach = from.distanceTo(to) / 2 + WildFire.WIDEST_CROWN;
    this.setup.forEachTree(x, z, reach, (tree) => {
      if (this.isCrossed(tree, from, to)) this.lightTree(tree);
    });
    this.setup.forEachBush(x, z, reach, (bush) => {
      if (!this.isCrossed(bush, from, to)) return;
      if (!this.isBurning) this.flames.setOrigin(from);
      this.findNearby(bush.x, bush.z, FIRE.ground.reach);
      this.catchBush(bush, bush.x, bush.z);
    });
  }

  public isInFire(feet: THREE.Vector3Like): boolean {
    if (this.things.isInFire(feet)) return true;
    if (!this.map.isBurning && !this.bushes.isBurning) return false;
    const { x, y, z } = feet;
    const heat = Math.max(this.map.heatAt(x, z), this.bushes.heatAt(x, z));
    if (heat < FIRE.player.heat) return false;
    return Math.abs(y - this.setup.ground.height(x, z)) < FIRE.player.lift;
  }

  public senseDanger(
    feet: THREE.Vector3Like,
    within: number,
    out: FireDanger,
  ): void {
    out.distance = Infinity;
    out.awayX = 0;
    out.awayZ = 0;
    if (!this.isBurning) return;
    const visit = (x: number, y: number, z: number): void => {
      const awayX = feet.x - x;
      const awayZ = feet.z - z;
      const distance = Math.hypot(awayX, awayZ);
      if (distance > within) return;
      if (Math.abs(feet.y - y) > WildFire.DANGER_HEIGHT) return;
      out.distance = Math.min(out.distance, distance);
      const weight = (1 - distance / within) ** 2 / Math.max(distance, 0.1);
      out.awayX += awayX * weight;
      out.awayZ += awayZ * weight;
    };
    this.map.forEachFlame(visit);
    this.trees.forEachFlame(visit);
    this.bushes.forEachFlame(visit);
    this.things.forEachFlame(visit);
  }

  public draw(delta: number, air: FireAir): void {
    this.flames.update(delta, air);
  }

  public update(delta: number, focus: THREE.Vector3, air: FireAir): void {
    const isRaining = air.wetness > FIRE.ground.wetFrom;
    this.isDamp = isRaining || air.isSnowy;
    this.map.update(delta, focus, air, this.setup.ground, this.catchPlants);
    const wetRate = isRaining ? FIRE.ground.wetRate : 1;
    this.trees.update(delta, wetRate);
    this.bushes.update(delta, wetRate);
    this.things.update(delta, wetRate, this.lightGrass);
    this.scorches.update(delta);
    if (!this.map.isBurning) {
      this.nearTrees.length = 0;
      this.nearBushes.length = 0;
    }
    this.map.upload(delta, this.trees.stamps, this.bushes.stamps);
    this.map.addFlames(this.flames);
    this.trees.addFlames(this.flames);
    this.bushes.addFlames(this.flames);
    this.things.addFlames(this.flames);
    this.scorches.addFlames(this.flames);
  }

  public destroy(): void {
    this.flames.destroy();
    this.things.destroy();
  }

  private readonly catchPlants = (x: number, z: number): void => {
    for (const tree of this.nearTrees)
      if (Math.hypot(tree.x - x, tree.z - z) < FIRE.trees.catchReach)
        this.trees.ignite(tree);
    for (const bush of this.nearBushes) this.catchBush(bush, x, z);
    this.things.catchFromGrass(x, this.setup.ground.height(x, z), z);
  };

  private readonly lightGrass = (flames: readonly ThingFlame[]): void => {
    const { ground } = this.setup;
    const { heightReach, wetReach } = FIRE.ground;
    for (const { x, y, z } of flames.map(({ point }) => point)) {
      if (Math.abs(y - ground.height(x, z)) > heightReach) continue;
      this.findNearby(x, z, wetReach);
      this.map.ignite(x, z, wetReach, ground, 1);
    }
  };

  private lightTree(tree: PlantSpot): void {
    if (!this.isBurning)
      this.flames.setOrigin(this.closest.set(tree.x, tree.ground, tree.z));
    this.trees.ignite(tree);
  }

  private catchBush(bush: PlantSpot, x: number, z: number): void {
    const reach = bush.radius + FIRE.bushes.catchReach;
    if (Math.hypot(bush.x - x, bush.z - z) > reach) return;
    if (!this.bushes.ignite(bush)) return;
    const { ground } = this.setup;
    this.map.ignite(bush.x, bush.z, FIRE.ground.wetReach, ground, 1);
  }

  private findNearby(x: number, z: number, reach: number): void {
    const { forEachTree, forEachBush } = this.setup;
    forEachTree(x, z, reach + FIRE.trees.catchReach, (tree) => {
      WildFire.addOnce(this.nearTrees, tree);
    });
    forEachBush(x, z, reach + 2, (bush) => {
      WildFire.addOnce(this.nearBushes, bush);
    });
  }

  private isCrossed(
    { crown, ground, height, radius, ...foot }: PlantSpot,
    from: THREE.Vector3,
    to: THREE.Vector3,
  ): boolean {
    const x = foot.x + foot.leanX;
    const z = foot.z + foot.leanZ;
    const stepX = to.x - from.x;
    const stepZ = to.z - from.z;
    const flat = stepX * stepX + stepZ * stepZ;
    const along = ((x - from.x) * stepX + (z - from.z) * stepZ) / flat;
    const share = flat < 1e-6 ? 1 : THREE.MathUtils.clamp(along, 0, 1);
    const { closest } = this;
    closest.lerpVectors(from, to, share);
    const aside = Math.hypot(closest.x - x, closest.z - z);
    const lift = (closest.y - ground) / height;
    if (lift < 0 || lift > 1) return false;
    switch (crown) {
      case 'round':
        return false;
      case 'cone':
        return lift > 0.18 && aside < radius * (1.1 - lift);
      case 'tuft':
        return lift > 0.7 && aside < radius * 0.8;
      case 'bush':
        return aside < radius;
    }
  }

  private static isLevelWith(plant: PlantSpot, y: number): boolean {
    return y > plant.ground - 1 && y < plant.ground + plant.height + 0.3;
  }

  private static addOnce(list: PlantSpot[], plant: PlantSpot): void {
    if (list.some(({ x, z }) => x === plant.x && z === plant.z)) return;
    list.push(plant);
  }

  private static nearest(
    { x, z }: THREE.Vector3,
    trees: readonly PlantSpot[],
  ): PlantSpot | null {
    const distance = (tree: PlantSpot): number =>
      Math.hypot(tree.x + tree.leanX - x, tree.z + tree.leanZ - z);
    return trees.reduce<PlantSpot | null>(
      (best, tree) => (best && distance(best) <= distance(tree) ? best : tree),
      null,
    );
  }
}
