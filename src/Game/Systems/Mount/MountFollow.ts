import * as THREE from 'three';
import type {
  MountCourse,
  MountFollowConfig,
  MountFollowStep,
} from '../../../Types/mount';
import type { PetLead } from '../../../Types/pets';
import type NavGrid from '../../Sim/Navigation/NavGrid';
import { lerpAngle } from '../../Utils/angle';

export default class MountFollow {
  private static readonly SPEED_EASE = 10;
  private static readonly TURN_EASE = 4;
  private static readonly TURNS_ABOVE = 0.8; // speed she moves at before her heading counts
  private static readonly CHANGE_SIDE = 1; // distance across her path before he takes that side
  private static readonly LOOK_AHEAD = { perSpeed: 0.7, min: 2, max: 6 };
  private static readonly ARRIVED = 0.5;

  private readonly config: MountFollowConfig;
  private readonly leader: PetLead;
  private readonly grid: NavGrid;
  private readonly lastSpot: THREE.Vector3;
  private readonly slot: { x: number; z: number };
  private heading: number; // the way she travels
  private side: number; // 1 or -1
  private stillFor: number;
  private checkIn: number; // time until he may set off again
  private warpIn: number; // time until he may look for a spot beside her again
  private lostFor: number;
  private apartFor: number; // time spent well above or below her

  public herSpeed: number;

  public constructor(
    config: MountFollowConfig,
    leader: PetLead,
    grid: NavGrid,
  ) {
    this.config = config;
    this.leader = leader;
    this.grid = grid;
    this.lastSpot = leader.position.clone();
    this.slot = { x: 0, z: 0 };
    this.heading = leader.facing;
    this.side = 1;
    this.stillFor = 0;
    this.checkIn = 0;
    this.warpIn = 0;
    this.lostFor = 0;
    this.apartFor = 0;
    this.herSpeed = 0;
  }

  public get isPromptDue(): boolean {
    return this.stillFor >= this.config.promptAfter;
  }

  public get isWaiting(): boolean {
    return this.stillFor > 0;
  }

  public track(delta: number): void {
    const { isMoving, position } = this.leader;
    this.stillFor = isMoving ? 0 : this.stillFor + delta;
    const x = position.x - this.lastSpot.x;
    const z = position.z - this.lastSpot.z;
    if (delta > 0) {
      const moved = Math.hypot(x, z);
      const speed = Math.min(moved / delta, this.config.speed);
      const share = 1 - Math.exp(-MountFollow.SPEED_EASE * delta);
      this.herSpeed += (speed - this.herSpeed) * share;
      if (speed > MountFollow.TURNS_ABOVE) {
        const turn = 1 - Math.exp(-MountFollow.TURN_EASE * delta);
        this.heading = lerpAngle(this.heading, Math.atan2(x, z), turn);
      }
    }
    this.lastSpot.copy(position);
  }

  public pace({ x, z }: THREE.Vector3, course: MountCourse): void {
    this.setSlot(x, z);
    const { heading, slot } = this;
    const aheadX = Math.sin(heading);
    const aheadZ = Math.cos(heading);
    const toX = slot.x - x;
    const toZ = slot.z - z;
    if (!this.leader.isMoving) {
      course.yaw = Math.atan2(toX, toZ);
      course.distance = Math.hypot(toX, toZ) - MountFollow.ARRIVED;
      return;
    }
    const { perSpeed, min, max } = MountFollow.LOOK_AHEAD;
    const look = THREE.MathUtils.clamp(this.herSpeed * perSpeed, min, max);
    course.yaw = Math.atan2(toX + aheadX * look, toZ + aheadZ * look);
    course.distance = toX * aheadX + toZ * aheadZ;
  }

  public next(
    delta: number,
    position: THREE.Vector3,
    speed: number,
    isComing: boolean,
  ): MountFollowStep {
    const { config, leader } = this;
    const distance = position.distanceTo(leader.position);
    this.checkIn -= delta;
    this.warpIn -= delta;
    if (distance <= config.startPast) {
      this.lostFor = 0;
      this.apartFor = 0;
      return 'stay';
    }
    const isLost = speed < config.lost.below || distance > config.lost.past;
    this.lostFor = isLost ? this.lostFor + delta : 0;
    const isApart =
      Math.abs(position.y - leader.position.y) > config.lost.height;
    this.apartFor = isApart ? this.apartFor + delta : 0;
    const isLanded = leader.isGrounded || leader.isSwimming;
    const isWarpDue =
      distance > config.warpPast ||
      this.lostFor > config.lost.after ||
      this.apartFor > config.lost.heightFor;
    if (isLanded && isWarpDue && this.warpIn <= 0) {
      this.warpIn = config.retryAfter;
      return 'warp';
    }
    if (isComing || this.checkIn > 0) return 'stay';
    this.checkIn = config.checkEvery;
    return 'setOff';
  }

  private setSlot(x: number, z: number): void {
    const { grid, heading, slot } = this;
    const { back, side } = this.config.slot;
    const { x: herX, z: herZ } = this.leader.position;
    const acrossX = Math.cos(heading);
    const acrossZ = -Math.sin(heading);
    const across = (x - herX) * acrossX + (z - herZ) * acrossZ;
    if (Math.abs(across) > MountFollow.CHANGE_SIDE)
      this.side = Math.sign(across);
    const region = grid.regionAt(herX, herZ);
    for (const sign of [this.side, -this.side]) {
      slot.x = herX + acrossX * side * sign;
      slot.z = herZ + acrossZ * side * sign;
      if (grid.walkable(slot.x, slot.z, region)) return;
    }
    slot.x = herX - Math.sin(heading) * back;
    slot.z = herZ - Math.cos(heading) * back;
  }
}
