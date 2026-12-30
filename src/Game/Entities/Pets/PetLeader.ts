import * as THREE from 'three';
import type { VillageHouse } from '../../../Types/villages';
import { houseAt } from '../../World/Villages/houseAt';
import type Player from '../Player/Player';
import type PetGround from './PetGround';

export default class PetLeader {
  private static readonly STEP_IN = 1.5; // from her last spot outside, farther and she did not walk in
  private static readonly LOW = 1.5; // over the ground, higher and pets could not wait there

  private readonly player: Player;
  private readonly ground: PetGround;
  private readonly outside: THREE.Vector3; // her last spot out of a house
  private readonly doorstep: THREE.Vector3; // where pets wait while she is in one
  private house: VillageHouse | null;
  private doorYaw: number;

  public constructor(player: Player, ground: PetGround) {
    this.player = player;
    this.ground = ground;
    this.outside = new THREE.Vector3().setScalar(Infinity);
    this.doorstep = new THREE.Vector3();
    this.house = null;
    this.doorYaw = 0;
  }

  public get isIndoors(): boolean {
    return this.house !== null;
  }

  public get position(): THREE.Vector3 {
    return this.house ? this.doorstep : this.player.position;
  }

  public get facing(): number {
    return this.house ? this.doorYaw : this.player.facing;
  }

  public get isMoving(): boolean {
    return !this.house && this.player.isMoving;
  }

  public get isSprinting(): boolean {
    return !this.house && this.player.isSprinting;
  }

  public get isAiming(): boolean {
    return !this.house && this.player.isAiming;
  }

  public get isBowOut(): boolean {
    return !this.house && this.player.isBowOut;
  }

  public get isInBoat(): boolean {
    return this.player.isInBoat;
  }

  public get isCarried(): boolean {
    return this.player.isCarried;
  }

  public get isGliding(): boolean {
    return this.player.isGliding;
  }

  public get isSwimming(): boolean {
    return !this.house && this.player.isSwimming;
  }

  public get isGrounded(): boolean {
    return this.house !== null || this.player.isGrounded;
  }

  public update(): void {
    const { isCarried, isGliding, position } = this.player;
    const { x, z } = position;
    if (isGliding || isCarried) {
      this.house = null;
      return;
    }
    const found = houseAt(x, z);
    if (!found) {
      this.house = null;
      this.outside.copy(position);
      return;
    }
    const { house, site } = found;
    if (house === this.house) return;
    this.house = house;
    const { outside, doorstep } = this;
    const [doorX, doorZ] = house.door;
    const isWalkedIn =
      outside.distanceTo(position) < PetLeader.STEP_IN &&
      outside.y - this.ground.getHeight(outside.x, outside.z) < PetLeader.LOW;
    if (isWalkedIn) doorstep.copy(outside);
    else doorstep.set(site.x + doorX, 0, site.z + doorZ);
    doorstep.y = this.ground.getHeight(doorstep.x, doorstep.z);
    this.doorYaw = Math.atan2(
      site.x + house.x - doorstep.x,
      site.z + house.z - doorstep.z,
    );
  }
}
