import { DEER } from '../../../Config/deer';
import { WATER } from '../../../Config/water';
import type { DeerDrink, DeerGround, DeerPoint } from '../../../Types/deer';
import type HeightField from '../../World/Terrain/HeightField';

export default class DeerWater {
  private static readonly TRIES = 160;
  private static readonly STEP = 0.1; // distance walked down the bank per try
  private static readonly GRADIENT = 0.5; // either side the bank's fall is read over

  private readonly heightField: HeightField;
  private readonly isOpen: DeerGround;
  private readonly fall: { x: number; z: number };

  public constructor(heightField: HeightField, isOpen: DeerGround) {
    this.heightField = heightField;
    this.isOpen = isOpen;
    this.fall = { x: 0, z: 0 };
  }

  public canDrinkFrom(x: number, z: number, region: number): boolean {
    return this.isBank(x, z) && this.walkDown(x, z, region) !== null;
  }

  public findSpots(
    { x, z }: DeerPoint,
    region: number,
    count: number,
  ): DeerDrink[] {
    const spots: DeerDrink[] = [];
    const { bankReach, gap } = DEER.drink;
    for (let i = 0; i < DeerWater.TRIES && spots.length < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const distance = Math.sqrt(Math.random()) * bankReach;
      const spot = this.walkDown(
        x + Math.sin(angle) * distance,
        z + Math.cos(angle) * distance,
        region,
      );
      if (!spot) continue;
      const isTaken = spots.some(
        (other) => Math.hypot(other.x - spot.x, other.z - spot.z) < gap,
      );
      if (!isTaken) spots.push(spot);
    }
    return spots;
  }

  private isBank(x: number, z: number): boolean {
    const height = this.heightField.getHeight(x, z) - WATER.level;
    return height > DEER.minAboveWater && height < DEER.drink.bankHeight;
  }

  private walkDown(x: number, z: number, region: number): DeerDrink | null {
    const { heightField, fall } = this;
    const { bankReach, edge, dip, muzzle, runUp } = DEER.drink;
    if (!this.isOpen(x, z, region)) return null;
    let spotX = x;
    let spotZ = z;
    for (let gone = 0; gone < bankReach; gone += DeerWater.STEP) {
      heightField.getGradient(spotX, spotZ, DeerWater.GRADIENT, fall);
      const steepness = Math.hypot(fall.x, fall.z);
      if (steepness === 0) return null;
      const dirX = -fall.x / steepness;
      const dirZ = -fall.z / steepness;
      const dips =
        heightField.getHeight(spotX + dirX * muzzle, spotZ + dirZ * muzzle) <
        WATER.level - dip;
      if (heightField.getHeight(spotX, spotZ) < WATER.level + edge && dips) {
        const fromX = spotX - dirX * runUp;
        const fromZ = spotZ - dirZ * runUp;
        return this.isOpen(fromX, fromZ, region)
          ? { x: spotX, z: spotZ, fromX, fromZ, isLinedUp: false }
          : null;
      }
      spotX += dirX * DeerWater.STEP;
      spotZ += dirZ * DeerWater.STEP;
      if (!this.isOpen(spotX, spotZ, region)) return null;
    }
    return null;
  }
}
