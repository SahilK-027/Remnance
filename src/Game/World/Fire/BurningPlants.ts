import * as THREE from 'three';
import type {
  BurningPlant,
  FlameVisit,
  PlantFireConfig,
  PlantSpot,
  PlantStamp,
} from '../../../Types/fire';
import type FlameCards from './FlameCards';

export default class BurningPlants {
  private static readonly CONE_FLAME = 0.68; // share of the flame size, a pine is too slim for full flames
  private static readonly GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5)); // spaces points evenly round a crown
  private static readonly TRUNK_RING = 0.12; // m from the middle of the trunk to its flames
  private static readonly PALM_RING = 0.24; // a palm's trunk is thick all the way up and would hide them

  private readonly config: PlantFireConfig;
  private readonly plants: BurningPlant[];
  private readonly flamePoint: THREE.Vector3;

  public constructor(config: PlantFireConfig) {
    this.config = config;
    this.plants = [];
    this.flamePoint = new THREE.Vector3();
  }

  public get count(): number {
    return this.plants.length;
  }

  public get isBurning(): boolean {
    return this.plants.some((plant) => this.isAlight(plant));
  }

  public get first(): PlantSpot | null {
    return this.plants.find((plant) => this.isAlight(plant))?.spot ?? null;
  }

  public get stamps(): readonly PlantStamp[] {
    return this.plants.map((plant) => ({
      spot: plant.spot,
      heat: this.heatOf(plant),
      burnt: this.burntOf(plant),
    }));
  }

  public heatAt(x: number, z: number): number {
    return this.plants.reduce((most, plant) => {
      const { spot } = plant;
      const isInside = Math.hypot(spot.x - x, spot.z - z) < spot.radius;
      return isInside ? Math.max(most, this.heatOf(plant)) : most;
    }, 0);
  }

  public forEachFlame(visit: FlameVisit): void {
    for (const plant of this.plants) {
      const { x, z, ground } = plant.spot;
      if (this.isAlight(plant)) visit(x, ground, z);
    }
  }

  public ignite(spot: PlantSpot): boolean {
    const isKnown = this.plants.some(
      ({ spot: { x, z } }) => x === spot.x && z === spot.z,
    );
    if (isKnown) return false;
    const alight = this.plants.filter((plant) => this.isAlight(plant));
    if (alight.length >= this.config.maxBurning) return false;
    this.plants.push({ spot, seed: Math.random(), age: 0 });
    return true;
  }

  public addFlames(flames: FlameCards): void {
    for (const plant of this.plants) {
      if (!this.isAlight(plant)) continue;
      this.addTrunk(flames, plant);
      this.addCrown(flames, plant);
    }
  }

  public update(delta: number, wetRate: number): void {
    const { burnTime, charTime, regrowTime } = this.config;
    for (let index = this.plants.length - 1; index >= 0; index--) {
      const plant = this.plants[index];
      if (!plant) continue;
      plant.age += this.isAlight(plant) ? delta * wetRate : delta;
      if (plant.age > burnTime + charTime + regrowTime)
        this.plants.splice(index, 1);
    }
  }

  private isAlight({ age }: BurningPlant): boolean {
    return age < this.config.burnTime;
  }

  private heatOf({ age }: BurningPlant): number {
    const { burnTime } = this.config;
    const { smoothstep } = THREE.MathUtils;
    return (
      smoothstep(age, 0, 0.5) * (1 - smoothstep(age, burnTime * 0.75, burnTime))
    );
  }

  private burntOf({ age }: BurningPlant): number {
    const { climbTime, burnTime, charTime, regrowTime } = this.config;
    const { smoothstep } = THREE.MathUtils;
    const from = burnTime + charTime;
    return (
      smoothstep(age, climbTime * 0.7, burnTime * 0.9) *
      (1 - smoothstep(age, from, from + regrowTime))
    );
  }

  private addTrunk(flames: FlameCards, plant: BurningPlant): void {
    const { climbTime, trunkFlames, trunkFlameSize } = this.config;
    const { carry, crown, height } = plant.spot;
    if (!carry) return;
    const ring =
      crown === 'tuft' ? BurningPlants.PALM_RING : BurningPlants.TRUNK_RING;
    const heat = this.heatOf(plant);
    const front = Math.min(1, plant.age / climbTime);
    for (let index = 0; index < trunkFlames; index++) {
      const share = (index + 0.3) / trunkFlames;
      const seed = (plant.seed + index * 0.37) % 1;
      const { x, y, z } = carry(
        this.flamePoint.set(
          Math.sin(index * 2.4) * ring,
          height * 0.6 * share,
          Math.cos(index * 2.4) * ring,
        ),
      );
      flames.addFlame(
        x,
        y,
        z,
        trunkFlameSize * (1.15 - share * 0.4) * (0.8 + seed * 0.4),
        seed,
        heat * THREE.MathUtils.smoothstep(front, share * 0.6, share),
      );
    }
  }

  private addCrown(flames: FlameCards, plant: BurningPlant): void {
    const { climbTime, crownFlames, flameSize, smokeSize } = this.config;
    const { age } = plant;
    const { ground, crown } = plant.spot;
    const heat = this.heatOf(plant);
    for (let index = 0; index < crownFlames; index++) {
      const lift = (index + 0.5) / crownFlames;
      const angle = index * BurningPlants.GOLDEN_ANGLE + plant.seed * 6;
      const seed = (plant.seed + index * 0.61) % 1;
      const lit =
        heat *
        THREE.MathUtils.smoothstep(
          age,
          climbTime * (0.45 + lift * 0.5),
          climbTime * (0.8 + lift * 0.7),
        );
      const { x, y, z } = this.placeFlame(plant.spot, lift, angle);
      const slim =
        crown === 'cone' ? BurningPlants.CONE_FLAME * (1.2 - lift * 0.6) : 1;
      const size =
        THREE.MathUtils.lerp(flameSize[0], flameSize[1], seed) * slim;
      flames.addFlame(x, y, z, size, seed, lit);
      flames.addEmber(x, y, z, seed, age, lit);
      if (index % 5 === 0) flames.add('glow', x, y, z, size * 1.7, seed, lit);
      if (index % 3 === 0) {
        const fall = (age * 0.32 + seed) % 1;
        flames.add(
          'scrap',
          x + Math.sin(fall * 9 + index) * 0.35,
          THREE.MathUtils.lerp(y, ground, fall),
          z,
          0.34 * (1.15 - fall),
          seed + 0.21,
          lit,
        );
      }
      if (index % 2 === 0)
        flames.addSmoke(x, y + size * 0.7, z, seed, age, smokeSize, lit);
    }
  }

  private placeFlame(
    { crown, x, z, leanX, leanZ, ground, height, radius }: PlantSpot,
    lift: number,
    angle: number,
  ): THREE.Vector3 {
    let ring: number;
    let y: number;
    switch (crown) {
      case 'round': {
        const reach = Math.min(radius * 0.72, height * 0.35);
        ring = Math.sqrt(1 - (lift * 1.7 - 0.85) ** 2) * reach;
        y = height - reach * 1.35 + (lift * 1.7 - 1.1) * reach;
        break;
      }
      case 'cone':
        ring = radius * 0.55 * (1 - lift);
        y = height * (0.22 + lift * 0.68);
        break;
      case 'tuft':
        ring = radius * 0.7 * Math.sqrt(lift);
        y = height * (0.86 - lift * 0.1);
        break;
      case 'bush':
        ring = radius * 0.6 * Math.sqrt(1 - lift);
        y = height * lift * 0.5;
        break;
    }
    return this.flamePoint.set(
      x + leanX + Math.cos(angle) * ring,
      ground + y,
      z + leanZ + Math.sin(angle) * ring,
    );
  }
}
