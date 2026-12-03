import * as THREE from 'three';
import { KIRO } from '../../../Config/kiro';
import type { Wolf, WolfSenses } from '../../../Types/wolves';
import type KiroIdle from './KiroIdle';
import type KiroMotion from './KiroMotion';

export default class KiroFollow {
  private static readonly PACE_WITHIN = 10; // m from her he runs level with her
  private static readonly HOLD_MOVED = 3; // m she moves off the ground before his hold spot is sought again
  private static readonly SETTLE_BLOCKED = 1; // s blocked or stuck before he gives up on the goal and stands
  private static readonly SETTLE_MOVED = 3; // m the goal moves before a settled Kiro sets off again
  private static readonly SETTLE_WITHIN = 8; // m from her on the ground, further he keeps trying and warps if lost

  private readonly motion: KiroMotion;
  private readonly idle: KiroIdle;
  private readonly hold: { x: number; z: number }; // walkable spot he waits at while she is off the ground
  private readonly herLast: { x: number; z: number }; // last walkable spot she stood on
  private heading: number; // rad, her smoothed travel heading while he paces her
  private holdFromX: number; // m, where she was when the hold spot was picked
  private holdFromZ: number;
  private blockedTime: number; // s getting nowhere toward the goal
  private settleX: number; // m, the goal he gave up on
  private settleZ: number;

  public constructor(motion: KiroMotion, idle: KiroIdle) {
    this.motion = motion;
    this.idle = idle;
    this.hold = { x: 0, z: 0 };
    this.herLast = { x: Number.NaN, z: Number.NaN };
    this.heading = Number.NaN;
    this.holdFromX = Number.NaN;
    this.holdFromZ = Number.NaN;
    this.blockedTime = 0;
    this.settleX = Number.NaN;
    this.settleZ = Number.NaN;
  }

  public follow(
    inyo: Readonly<WolfSenses>,
    isOnGround: boolean,
    threat: Wolf | null,
    delta: number,
  ): void {
    const motion = this.motion;
    const goal = isOnGround
      ? this.groundGoal(inyo)
      : this.holdGoal(inyo.x, inyo.z);
    if (!goal) {
      this.stand(inyo, threat, delta);
      return;
    }
    const { x: goalX, z: goalZ } = goal;
    const herSpeed = isOnGround ? inyo.speed : 0;
    const inyoDistance = motion.distanceTo(inyo.x, inyo.z);
    const goalDistance = motion.distanceTo(goalX, goalZ);
    if (
      Number.isFinite(this.settleX) &&
      Math.hypot(goalX - this.settleX, goalZ - this.settleZ) >
        KiroFollow.SETTLE_MOVED
    )
      this.settleX = Number.NaN;
    const isSettled = Number.isFinite(this.settleX);
    const isNear = isOnGround && inyoDistance < KIRO.nearDistance;
    if (
      !motion.isMoving &&
      !isSettled &&
      ((herSpeed > KIRO.startSpeed && goalDistance > KIRO.startDistance) ||
        (isOnGround
          ? inyoDistance > KIRO.nearDistance + 1.5
          : goalDistance > KIRO.nearDistance))
    )
      motion.isMoving = true;
    else if (
      motion.isMoving &&
      herSpeed < 0.6 &&
      (goalDistance < KIRO.stopDistance || isNear)
    )
      motion.isMoving = false;

    if (!motion.isMoving) {
      this.stand(inyo, threat, delta);
      return;
    }
    if (motion.getUp()) return;
    motion.idleTime = 0;
    const body = motion.body;
    this.blockedTime =
      body.isBlocked || body.stuckTime > 0.5 ? this.blockedTime + delta : 0;
    if (
      this.blockedTime > KiroFollow.SETTLE_BLOCKED &&
      (!isOnGround || inyoDistance < KiroFollow.SETTLE_WITHIN)
    ) {
      this.settleX = goalX;
      this.settleZ = goalZ;
      this.blockedTime = 0;
      motion.isMoving = false;
      this.stand(inyo, threat, delta);
      return;
    }
    if (isOnGround && herSpeed > 1 && inyoDistance < KiroFollow.PACE_WITHIN) {
      this.pace(inyo, delta);
      return;
    }
    this.heading = Number.NaN;
    const speed = THREE.MathUtils.clamp(
      herSpeed + goalDistance * KIRO.catchUp,
      1.4,
      KIRO.maxSpeed,
    );
    motion.chase(goalX, goalZ, speed, delta);
    motion.pickGait(goalDistance, false, delta, herSpeed);
  }

  private stand(
    inyo: Readonly<WolfSenses>,
    threat: Wolf | null,
    delta: number,
  ): void {
    this.motion.gaitCurrent = null;
    this.heading = Number.NaN;
    this.blockedTime = 0;
    this.idle.update(inyo, threat, delta);
  }

  private groundGoal(inyo: Readonly<WolfSenses>): { x: number; z: number } {
    this.herLast.x = inyo.x;
    this.herLast.z = inyo.z;
    this.holdFromX = Number.NaN;
    return this.motion.reachableSlot(inyo);
  }

  private holdGoal(x: number, z: number): { x: number; z: number } | null {
    const hold = this.hold;
    const hasHold = Number.isFinite(this.holdFromX);
    if (
      hasHold &&
      Math.hypot(x - this.holdFromX, z - this.holdFromZ) <=
        KiroFollow.HOLD_MOVED
    )
      return hold;
    this.holdFromX = x;
    this.holdFromZ = z;
    if (this.motion.nearestOpen(x, z, KIRO.shore.herSnap)) {
      hold.x = this.motion.spot.x;
      hold.z = this.motion.spot.z;
      return hold;
    }
    if (hasHold) return hold;
    if (!Number.isFinite(this.herLast.x)) {
      this.holdFromX = Number.NaN;
      return null;
    }
    hold.x = this.herLast.x;
    hold.z = this.herLast.z;
    return hold;
  }

  private pace(inyo: Readonly<WolfSenses>, delta: number): void {
    const motion = this.motion;
    const body = motion.body;
    const { clamp, euclideanModulo } = THREE.MathUtils;
    const travel = Math.atan2(inyo.velocityX, inyo.velocityZ);
    if (!Number.isFinite(this.heading)) this.heading = travel;
    const turn =
      euclideanModulo(travel - this.heading + Math.PI, Math.PI * 2) - Math.PI;
    this.heading += turn * (1 - Math.exp(-delta * KIRO.headingFollow));
    const headingX = Math.sin(this.heading);
    const headingZ = Math.cos(this.heading);
    const slotX = inyo.x - headingX * KIRO.slotBack - headingZ * KIRO.slotSide;
    const slotZ = inyo.z - headingZ * KIRO.slotBack + headingX * KIRO.slotSide;
    const behind = (slotX - body.x) * headingX + (slotZ - body.z) * headingZ;
    const lookAhead = clamp(inyo.speed * 0.7, 3, 7);
    let speed = clamp(
      inyo.speed + behind * KIRO.catchUp,
      inyo.speed * 0.55,
      KIRO.maxSpeed,
    );
    const ahead = (body.x - inyo.x) * headingX + (body.z - inyo.z) * headingZ;
    if (ahead > -0.2) speed = Math.min(speed, inyo.speed * 0.5);
    motion.chase(
      slotX + headingX * lookAhead,
      slotZ + headingZ * lookAhead,
      speed,
      delta,
      Math.max(0, behind) + lookAhead,
    );
    motion.pickGait(behind, false, delta, inyo.speed);
  }
}
