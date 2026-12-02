import * as THREE from 'three';
import { KIRO } from '../../../Config/kiro';
import type { Wolf, WolfSenses } from '../../../Types/wolves';
import type KiroIdle from './KiroIdle';
import type KiroMotion from './KiroMotion';

export default class KiroFollow {
  private static readonly PACE_WITHIN = 10; // m from her he runs level with her
  private static readonly WAIT_GAP = 5; // m from her he stops while she is on the water
  private static readonly WAIT_MOVED = 10; // m she moves before he gets up from waiting
  private static readonly UNDER_GLIDER = 3; // m off her shadow he stands
  private static readonly SETTLE_STUCK = 1; // s stuck before he gives up on the slot and stands
  private static readonly SETTLE_WITHIN = 8; // m from her, further he keeps trying and warps if lost

  private readonly motion: KiroMotion;
  private readonly idle: KiroIdle;
  private heading: number; // rad, her smoothed travel heading while he paces her
  private waitX: number; // m, where she was when he settled on the shore
  private waitZ: number;

  public constructor(motion: KiroMotion, idle: KiroIdle) {
    this.motion = motion;
    this.idle = idle;
    this.heading = Number.NaN;
    this.waitX = Number.NaN;
    this.waitZ = Number.NaN;
  }

  public follow(
    inyo: Readonly<WolfSenses>,
    threat: Wolf | null,
    delta: number,
  ): void {
    const motion = this.motion;
    const inyoDistance = motion.distanceTo(inyo.x, inyo.z);
    const { x: slotX, z: slotZ } = motion.reachableSlot(inyo);
    const slotDistance = motion.distanceTo(slotX, slotZ);
    if (
      !motion.isMoving &&
      ((inyo.speed > KIRO.startSpeed && slotDistance > KIRO.startDistance) ||
        inyoDistance > KIRO.nearDistance + 1.5)
    )
      motion.isMoving = true;
    else if (
      motion.isMoving &&
      inyo.speed < 0.6 &&
      (slotDistance < KIRO.stopDistance || inyoDistance < KIRO.nearDistance)
    )
      motion.isMoving = false;

    if (!motion.isMoving) {
      motion.gaitCurrent = null;
      this.idle.update(inyo, threat, delta);
      return;
    }
    if (motion.getUp()) return;
    motion.idleTime = 0;
    if (inyo.speed > 1 && inyoDistance < KiroFollow.PACE_WITHIN) {
      this.pace(inyo, delta);
      return;
    }
    this.heading = Number.NaN;
    const speed = THREE.MathUtils.clamp(
      inyo.speed + slotDistance * KIRO.catchUp,
      1.4,
      KIRO.maxSpeed,
    );
    motion.chase(slotX, slotZ, speed, delta);
    motion.pickGait(slotDistance, false, delta, inyo.speed);
    if (
      motion.body.stuckTime > KiroFollow.SETTLE_STUCK &&
      inyoDistance < KiroFollow.SETTLE_WITHIN
    )
      motion.isMoving = false;
  }

  public runUnder(
    inyo: Readonly<WolfSenses>,
    threat: Wolf | null,
    delta: number,
  ): void {
    const motion = this.motion;
    const distance = motion.distanceTo(inyo.x, inyo.z);
    motion.isMoving = distance > KiroFollow.UNDER_GLIDER;
    if (!motion.isMoving) {
      this.idle.update(inyo, threat, delta);
      return;
    }
    if (motion.getUp()) return;
    motion.chase(
      inyo.x,
      inyo.z,
      THREE.MathUtils.clamp(
        inyo.speed * 1.05 + distance * 0.5,
        2,
        KIRO.maxSpeed,
      ),
      delta,
    );
    motion.pickGait(distance, true, delta, inyo.speed);
    motion.idleTime = 0;
  }

  public wait(
    inyo: Readonly<WolfSenses>,
    threat: Wolf | null,
    delta: number,
  ): void {
    const motion = this.motion;
    const body = motion.body;
    const distance = motion.distanceTo(inyo.x, inyo.z);
    if (motion.isResting && !threat) {
      const moved = Number.isFinite(this.waitX)
        ? Math.hypot(inyo.x - this.waitX, inyo.z - this.waitZ)
        : Infinity;
      if (moved < KiroFollow.WAIT_MOVED) {
        this.idle.update(inyo, threat, delta);
        return;
      }
    }
    if (distance <= KiroFollow.WAIT_GAP) {
      motion.isMoving = false;
      this.idle.update(inyo, threat, delta);
      return;
    }
    if (motion.getUp()) return;
    const left = motion.brain.goTo(
      body,
      inyo.x,
      inyo.z,
      THREE.MathUtils.clamp(distance * 0.6, 1.4, 9),
      delta,
      true,
    );
    motion.pickGait(distance - KiroFollow.WAIT_GAP, false, delta, inyo.speed);
    if (body.path.count > 0 && !body.path.reached && left < 1.5) {
      if (motion.isMoving || !Number.isFinite(this.waitX)) {
        this.waitX = inyo.x;
        this.waitZ = inyo.z;
      }
      motion.isMoving = false;
      this.idle.update(inyo, threat, delta);
      return;
    }
    this.waitX = Number.NaN;
    motion.isMoving = true;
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
    );
    motion.pickGait(behind, false, delta, inyo.speed);
  }
}
