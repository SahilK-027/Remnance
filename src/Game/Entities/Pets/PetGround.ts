import type { PetSurface } from '../../../Types/pets';
import type { Walker } from '../../../Types/villages';
import type HeightField from '../../World/Terrain/HeightField';
import type VillageFloors from '../../World/Villages/VillageFloors';

export default class PetGround implements PetSurface {
  private readonly heightField: HeightField;
  private readonly floors: VillageFloors;

  public constructor(heightField: HeightField, floors: VillageFloors) {
    this.heightField = heightField;
    this.floors = floors;
  }

  public getHeight(x: number, z: number): number {
    return this.heightField.getHeight(x, z) + this.floors.rise(x, z);
  }

  public isWall(x: number, z: number, walker: Walker = 'pet'): boolean {
    return this.floors.blocks(x, z, walker);
  }
}
