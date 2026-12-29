import * as THREE from 'three';
import { KIRO } from '../../../Config/kiro';
import { WOLF_STATE } from '../../../Config/wolves';
import type { KiroGait } from '../../../Types/kiro';
import type { PetFoe } from '../../../Types/petDefence';
import type { Wolf, WolfSenses } from '../../../Types/wolves';
import { enterState } from '../../Sim/Behaviour/stateMachine';
import type NavGrid from '../../Sim/Navigation/NavGrid';
import type HeightField from '../../World/Terrain/HeightField';
import type WolfBrain from '../Wolves/WolfBrain';
import type WolfRig from '../Wolves/WolfRig';

export default class KiroMotion {
  public static readonly OWN_CLIP = WOLF_STATE.circle; // the body leaves the clip to him in this state
  public static readonly FOLLOW = WOLF_STATE.wander; // the body picks the clip by speed
  private static readonly BRAKE = 6;
  private static readonly SHARP_TURN = 1.2; // off the goal, more and he slows to turn
  private static readonly TURN_SHARE = 0.3; // of his speed kept through a sharp turn
  private static readonly SLOWEST = 1.4;
  private static readonly STEER_NEAR = 14; // nearer in plain sight he steers straight
  private static readonly MOVING = 0.25;
  private static readonly STALLED = 0.3; // time getting nowhere before he stands instead of running on the spot

  private readonly heightField: HeightField;
  private readonly point: { x: number; z: number };
  private gaitTime: number;
  private burstTime: number;
  private wasSprinting: boolean;

  public readonly body: Wolf;
  public readonly rig: WolfRig;
  public readonly brain: WolfBrain;
  public readonly grid: NavGrid;
  public isMoving: boolean;
  public isResting: boolean;
  public standTime: number;
  public clipTime: number;
  public idleTime: number;
  public look: number;
  public gait: KiroGait | null;
  public gaitCurrent: KiroGait | null;

  public constructor(
    body: Wolf,
    rig: WolfRig,
    brain: WolfBrain,
    grid: NavGrid,
    heightField: HeightField,
  ) {
    this.body = body;
    this.rig = rig;
    this.brain = brain;
    this.grid = grid;
    this.heightField = heightField;
    this.point = { x: 0, z: 0 };
    this.isMoving = false;
    this.isResting = false;
    this.standTime = 0;
    this.clipTime = 0;
    this.idleTime = 0;
    this.look = 0;
    this.gait = null;
    this.gaitCurrent = null;
    this.gaitTime = 0;
    this.burstTime = 0;
    this.wasSprinting = false;
  }

  public get isOnTheMove(): boolean {
    const body = this.body;
    return body.speed >= KiroMotion.MOVING || body.desiredSpeed > 0;
  }

  public get spot(): { readonly x: number; readonly z: number } {
    return this.point;
  }

  public reachableSlot(inyo: Readonly<WolfSenses>): { x: number; z: number } {
    const { body, grid, point } = this;
    if (this.isBeside(inyo)) {
      point.x = body.x;
      point.z = body.z;
      return point;
    }
    const slot = this.slot(inyo);
    const { slotSnap, herSnap } = KIRO.shore;
    const island = this.herIsland(inyo);
    if (this.isOpen(slot.x, slot.z) && this.isOnIsland(slot.x, slot.z, island))
      return slot;
    if (this.nearestOpen(slot.x, slot.z, slotSnap, island)) return point;
    if (this.nearestOpen(inyo.x, inyo.z, herSnap, island)) return point;
    if (grid.nearestWalkable(inyo.x, inyo.z, body.region, point, herSnap))
      return point;
    return this.slot(inyo);
  }

  public isOpen(x: number, z: number): boolean {
    const grid = this.grid;
    return (
      grid.walkable(x, z, this.body.region) &&
      grid.islandSize(x, z) >= KIRO.minIsland
    );
  }

  public nearestOpen(
    x: number,
    z: number,
    radius: number,
    island = -1,
  ): boolean {
    return this.grid.nearestWalkable(
      x,
      z,
      this.body.region,
      this.point,
      radius,
      KIRO.minIsland,
      island,
    );
  }

  public herIsland(inyo: Readonly<WolfSenses>): number {
    const grid = this.grid;
    const here = grid.islandAt(inyo.x, inyo.z);
    if (here >= 0) return here;
    const own = grid.islandAt(this.body.x, this.body.z);
    if (own >= 0 && this.nearestOpen(inyo.x, inyo.z, KIRO.herStand, own))
      return own;
    if (!this.nearestOpen(inyo.x, inyo.z, KIRO.shore.herSnap)) return -1;
    return grid.islandAt(this.point.x, this.point.z);
  }

  public isLevel(inyo: Readonly<WolfSenses>, x: number, z: number): boolean {
    const height = this.heightField.getHeight(x, z);
    return Math.abs(height - inyo.y) <= KIRO.apart.height;
  }

  public isApart(inyo: Readonly<WolfSenses>): boolean {
    const { x, z, region } = this.body;
    return (
      !this.isLevel(inyo, x, z) &&
      !this.grid.lineOfSight(x, z, inyo.x, inyo.z, region)
    );
  }

  public isCutOff(inyo: Readonly<WolfSenses>): boolean {
    const { grid } = this;
    const { x, z } = this.body;
    const island = this.herIsland(inyo);
    return (
      island >= 0 && grid.islandAt(x, z) !== island && !this.isBeside(inyo)
    );
  }

  public isBeside(inyo: Readonly<WolfSenses>): boolean {
    const { x, z } = this.body;
    return (
      this.grid.islandAt(inyo.x, inyo.z) < 0 &&
      this.distanceTo(inyo.x, inyo.z) < KIRO.shore.herSnap &&
      this.isLevel(inyo, x, z)
    );
  }

  public isOnIsland(x: number, z: number, island: number): boolean {
    return island < 0 || this.grid.islandAt(x, z) === island;
  }

  public slot(inyo: Readonly<WolfSenses>): { x: number; z: number } {
    const facingX = Math.sin(inyo.facingSlow);
    const facingZ = Math.cos(inyo.facingSlow);
    this.point.x = inyo.x - facingX * KIRO.slotBack - facingZ * KIRO.slotSide;
    this.point.z = inyo.z - facingZ * KIRO.slotBack + facingX * KIRO.slotSide;
    const { x, z } = this.grid.clearOfProps(this.point.x, this.point.z);
    this.point.x = x;
    this.point.z = z;
    return this.point;
  }

  public distanceTo(x: number, z: number): number {
    return Math.hypot(x - this.body.x, z - this.body.z);
  }

  public yawTo(x: number, z: number): number {
    const body = this.body;
    return (
      THREE.MathUtils.euclideanModulo(
        Math.atan2(x - body.x, z - body.z) - body.agent.yaw + Math.PI,
        Math.PI * 2,
      ) - Math.PI
    );
  }

  public chase(
    goalX: number,
    goalZ: number,
    speed: number,
    delta: number,
    stopIn = this.distanceTo(goalX, goalZ),
  ): void {
    const body = this.body;
    ({ x: goalX, z: goalZ } = this.grid.clearOfProps(goalX, goalZ));
    const turn = Math.abs(this.yawTo(goalX, goalZ));
    speed = Math.min(
      speed,
      Math.max(KiroMotion.SLOWEST, Math.sqrt(2 * KiroMotion.BRAKE * stopIn)),
      turn > KiroMotion.SHARP_TURN
        ? Math.max(KiroMotion.SLOWEST, speed * KiroMotion.TURN_SHARE)
        : Infinity,
    );
    if (
      this.distanceTo(goalX, goalZ) < KiroMotion.STEER_NEAR &&
      this.grid.lineOfSight(body.x, body.z, goalX, goalZ, body.region)
    ) {
      this.brain.steerTo(body, goalX, goalZ, speed, false);
      body.routeOk = true;
      body.pathTime = 0;
    } else {
      this.brain.goTo(body, goalX, goalZ, speed, delta, false);
    }
    if (body.desiredSpeed > body.speed && !body.isBlocked)
      body.speed = Math.min(body.desiredSpeed, body.speed + KIRO.boost * delta);
  }

  public pickGait(
    behind: number,
    isGliding: boolean,
    delta: number,
    inyoSpeed: number,
  ): void {
    const current = this.gaitCurrent ?? 'Trot';
    const sprinting = inyoSpeed > KIRO.sprintAbove;
    if (sprinting && !this.wasSprinting) this.burstTime = KIRO.sprintBurst;
    this.wasSprinting = sprinting;
    this.burstTime = Math.max(0, this.burstTime - delta);
    const trotTop = this.rig.clipSpeed('Trot') * KIRO.trotTop;
    const tooFast = inyoSpeed > (current === 'Run' ? trotTop * 0.9 : trotTop);
    const run =
      isGliding ||
      tooFast ||
      (this.burstTime > 0 && behind > -0.5) ||
      behind > (current === 'Run' ? KIRO.runUntil : KIRO.runBehind);
    const want: KiroGait = run ? 'Run' : 'Trot';
    if (want === current) {
      this.gaitTime = 0;
    } else {
      this.gaitTime += delta;
      const wait =
        want === 'Trot'
          ? KIRO.gaitDown
          : this.burstTime > 0
            ? 0.05
            : KIRO.gaitUp;
      if (this.gaitTime > wait) {
        this.gaitCurrent = want;
        this.gaitTime = 0;
      }
    }
    this.gait = this.gaitCurrent ?? 'Trot';
  }

  public moveBody(
    delta: number,
    other: Wolf | null,
    headOn: Wolf | null,
  ): void {
    const body = this.body;
    if (this.isResting || this.standTime > 0) return;
    const own = this.isOnTheMove;
    if (own && headOn) this.look = this.yawTo(headOn.x, headOn.z);
    if (own) {
      enterState(body.clock, KiroMotion.OWN_CLIP);
      body.holdTime = 0;
    }
    this.brain.body(body, delta, other);
    enterState(body.clock, KiroMotion.FOLLOW);
    if (own) this.applyGait();
  }

  public fightBody(delta: number, foe: PetFoe | null): void {
    this.brain.body(this.body, delta, foe);
    enterState(this.body.clock, KiroMotion.FOLLOW);
  }

  public paceRun(): void {
    const { clipSpeed, scale } = KIRO.run;
    const { rig, body } = this;
    rig.setTimeScale(
      THREE.MathUtils.clamp(
        body.speed / (clipSpeed * rig.sizeScale),
        scale.min,
        scale.max,
      ),
    );
  }

  public rest(delta: number): void {
    const body = this.body;
    const rig = this.rig;
    body.desiredSpeed = 0;
    this.isMoving = false;
    if (this.isResting) {
      if (this.clipTime > 0 && (this.clipTime -= delta) <= 0)
        rig.play('LieLoop', { fade: 0.35 });
      return;
    }
    if (body.speed > 0.3) return;
    this.isResting = true;
    body.speed = 0;
    this.clipTime = rig.play('LieDown', { loop: false, fade: 0.3 });
    if (!this.clipTime) rig.play('LieLoop', { fade: 0.3 });
  }

  public lieDown(timeScale: number): void {
    const body = this.body;
    this.isMoving = false;
    this.isResting = true;
    body.speed = 0;
    body.desiredSpeed = 0;
    this.clipTime =
      this.rig.play('LieDown', { loop: false, fade: 0.3, timeScale }) /
      timeScale;
    if (!this.clipTime) this.rig.play('LieLoop', { fade: 0.3 });
  }

  public getUp(): boolean {
    if (!this.isResting) return false;
    this.isResting = false;
    const speed = KIRO.getUpSpeed;
    this.standTime =
      this.rig.play('GetUp', { loop: false, fade: 0.25, timeScale: speed }) /
      speed;
    this.idleTime = 0;
    this.body.desiredSpeed = 0;
    return true;
  }

  public tickStand(delta: number): void {
    const body = this.body;
    this.standTime -= delta;
    body.desiredSpeed = 0;
    body.speed = 0;
    if (this.standTime <= 0) this.rig.play('Idle', { fade: 0.4 });
  }

  public placeAt(x: number, y: number, z: number, yaw: number): void {
    const body = this.body;
    body.x = x;
    body.z = z;
    body.y = y;
    body.agent.x = x;
    body.agent.z = z;
    body.agent.yaw = yaw;
    body.desiredYaw = yaw;
    body.yawVelocity = 0;
    body.headingX = Number.NaN;
    body.region = this.grid.regionAt(x, z);
    body.path.count = 0;
    body.pathTime = 0;
    body.routeOk = true;
    body.stuckTime = 0;
    body.lastX = x;
    body.lastZ = z;
  }

  public applyTransform(delta: number): void {
    const body = this.body;
    const rig = this.rig;
    const field = this.heightField;
    const yaw = body.agent.yaw;
    body.y = field.getHeight(body.x, body.z);
    const half = rig.length * 0.3;
    const aheadX = Math.sin(yaw) * half;
    const aheadZ = Math.cos(yaw) * half;
    const rise =
      field.getHeight(body.x + aheadX, body.z + aheadZ) -
      field.getHeight(body.x - aheadX, body.z - aheadZ);
    const pitch = THREE.MathUtils.clamp(-Math.atan2(rise, half * 2), -0.5, 0.5);
    const share = 1 - Math.exp(-delta * 6);
    body.pitch += (pitch - body.pitch) * share;
    body.roll -= body.roll * share;
    body.lift -= body.lift * share;
    rig.holder.position.set(body.x, body.y + body.lift, body.z);
    rig.holder.rotation.set(body.pitch, yaw, body.roll);
  }

  private applyGait(): void {
    const rig = this.rig;
    const body = this.body;
    const gait = this.gait ?? (rig.currentName === 'Walk' ? 'Walk' : 'Trot');
    const stalled = body.isBlocked || body.stuckTime > KiroMotion.STALLED;
    if (stalled || body.speed < KiroMotion.MOVING) {
      const name = rig.currentName;
      const stopping = body.desiredSpeed <= 0 || stalled;
      if (stopping && (name === 'Trot' || name === 'Run' || name === 'Walk'))
        rig.play('Idle', { fade: 0.3 });
      if (stopping) return;
    }
    rig.play(gait, { fade: 0.25 });
    if (gait === 'Run') {
      this.paceRun();
      return;
    }
    rig.setTimeScale(
      THREE.MathUtils.clamp(
        body.speed / rig.clipSpeed(gait),
        0.5,
        KIRO.trotTop,
      ),
    );
  }
}
