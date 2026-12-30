import * as THREE from 'three';
import { FIGHT_VIEW } from '../../../../Config/fightView';
import { SHIO } from '../../../../Config/shio';
import { WATER } from '../../../../Config/water';
import type { ArrowKind } from '../../../../Types/archery';
import type { PetLead } from '../../../../Types/pets';
import type { InyoSense, ShioEvents, ShioSetup } from '../../../../Types/shio';
import EventEmitter from '../../../Core/EventEmitter';
import StepAside from '../../../Systems/FightView/StepAside';
import ModelWarp from '../../../Systems/Warp/ModelWarp';
import { shortestAngle } from '../../../Utils/angle';
import { rollRange } from '../../../Utils/random';
import DangerSense from '../../Animals/DangerSense';
import HuntMark from '../../Animals/HuntMark';
import type Koi from '../../Koi/Koi';
import ShioGoal from './ShioGoal';
import ShioHunt from './ShioHunt';
import ShioMotion from './ShioMotion';
import ShioNav from './ShioNav';
import ShioPrints from './ShioPrints';
import ShioRig from './ShioRig';

interface Errand {
  readonly x: number;
  readonly z: number;
  sniffTime: number;
  goTime: number;
  isThere: boolean;
  isDown: boolean;
}

export default class Shio {
  private static readonly SENSE_EASE = 0.25;
  private static readonly SENSE_JUMP = 40;
  private static readonly TRAVEL_FACING = 1;
  private static readonly SET_OFF_EXTRA = 1.5; // past nearDistance he sets off even while she stands
  private static readonly SETTLE_SPEED = 0.6;
  private static readonly PACE_RANGE = 10; // nearer and moving he paces her
  private static readonly PACE_FROM = 1;
  private static readonly FAST_DIVE_SHARE = 0.4;
  private static readonly CATCH_UP_MIN = 1.4;
  private static readonly CARROT_PER_SPEED = 0.7; // how long at her pace he steers ahead of his slot
  private static readonly CARROT_MIN = 3;
  private static readonly CARROT_MAX = 7;
  private static readonly PACE_LAG = 0.55;
  private static readonly AHEAD_FROM = -0.2; // along her line past which he is level with her
  private static readonly AHEAD_PACE = 0.5;
  private static readonly PIVOT_GAIN = 2.2;
  private static readonly PIVOT_DONE = 0.3;
  private static readonly PIVOT_SPINNING = 0.05;
  private static readonly PIVOT_WALK_FLOOR = 0.35; // share of turnWalk at the slowest turn
  private static readonly TREAD_RATE = 0.35;
  private static readonly ERRAND_TRIES = 6;
  private static readonly ERRAND_NEAR = 1.2;
  private static readonly ERRAND_REACHED = 0.5;
  private static readonly ERRAND_GIVE_UP = 6;
  private static readonly ERRAND_STUCK = 0.6;
  private static readonly SLOT_LEVEL = 2; // above or below her his side may be, else he takes the other
  private static readonly ESCAPE_SNAP = 4; // round the point he runs to when scared

  private readonly scene: THREE.Scene;
  private readonly player: PetLead;
  private readonly rig: ShioRig;
  private readonly prints: ShioPrints;
  private readonly warp: ModelWarp;
  private readonly motion: ShioMotion;
  private readonly nav: ShioNav;
  private readonly goal: ShioGoal;
  private readonly stepAside: StepAside;
  private readonly hunt: ShioHunt;
  private readonly mark: HuntMark;
  private readonly koi: Koi;
  private readonly fear: DangerSense;
  private readonly inyo: InyoSense;
  private readonly slotSpot: THREE.Vector2; // x, z
  private isMoving: boolean;
  private isSitting: boolean;
  private isPivoting: boolean;
  private pivotRate: number;
  private lockTime: number;
  private idleTime: number;
  private errand: Errand | null;
  private errandIn: number; // time until the next errand, NaN until first standing
  private glideTime: number; // time left in which a far Shio is warped after her glide
  private paceHeading: number; // Inyo's smoothed travel line, NaN when not pacing

  public readonly events: EventEmitter<ShioEvents>;
  public isOut: boolean;

  public constructor(setup: ShioSetup) {
    this.events = new EventEmitter();
    this.scene = setup.scene;
    this.player = setup.player;
    this.rig = new ShioRig(setup.model);
    this.prints = new ShioPrints(
      setup.pawSink,
      this.rig.holder,
      this.rig.model,
    );
    this.warp = new ModelWarp({
      scene: setup.scene,
      camera: setup.camera,
      group: this.rig.holder,
      model: this.rig.model,
      length: SHIO.length,
      pixelHeight: setup.pixelHeight,
    });
    this.nav = new ShioNav(setup.navGrid, setup.ground);
    this.motion = new ShioMotion(setup.ground, this.nav);
    this.goal = new ShioGoal(this.nav);
    this.stepAside = new StepAside(setup.fightView);
    this.koi = setup.koi;
    this.fear = new DangerSense(setup.fire, () => {
      const { x, y, z } = this.motion.body;
      this.events.emit('spooked', { x, y, z });
    });
    this.mark = new HuntMark(
      setup.scene,
      setup.markSeenTexture,
      setup.markChaseTexture,
      setup.camera,
    );
    this.hunt = new ShioHunt(setup.koi, this.motion, this.rig, this.mark);
    this.inyo = {
      x: 0,
      y: 0,
      z: 0,
      vx: 0,
      vz: 0,
      speed: 0,
      facing: 0,
      slowFacing: Number.NaN,
      lastX: Number.NaN,
      lastZ: Number.NaN,
    };
    this.slotSpot = new THREE.Vector2();
    this.isMoving = false;
    this.isSitting = false;
    this.isPivoting = false;
    this.pivotRate = 0;
    this.lockTime = 0;
    this.idleTime = 0;
    this.errand = null;
    this.errandIn = Number.NaN;
    this.paceHeading = Number.NaN;
    this.glideTime = 0;
    this.isOut = false;
  }

  public get root(): THREE.Group {
    return this.rig.holder;
  }

  public get state(): string {
    if (this.hunt.phase) return `hunt ${this.hunt.phase}`;
    if (this.lockTime > 0) return this.rig.current;
    if (this.isSitting) return 'sitting';
    if (this.errand) return 'sniffing';
    if (this.isMoving) return this.nav.isOffGrid ? 'off grid' : 'following';
    if (this.isPivoting) return 'turning';
    return 'standing';
  }

  public get navState(): string {
    if (this.nav.isOffGrid) return 'off grid';
    if (this.goal.isSettled) return 'settled';
    if (this.nav.isBlocked) return 'blocked';
    return 'clear';
  }

  public get speed(): number {
    return this.motion.body.speed;
  }

  public get isInWater(): boolean {
    return this.motion.body.isInWater;
  }

  public get distanceToInyo(): number {
    const body = this.motion.body;
    return Math.hypot(this.inyo.x - body.x, this.inyo.z - body.z);
  }

  public get canHunt(): boolean {
    return this.isOut && this.hunt.hasOffer;
  }

  public get isHunting(): boolean {
    return this.hunt.phase !== null;
  }

  public setOut(isOut: boolean): void {
    if (isOut === this.isOut) return;
    this.isOut = isOut;
    if (!isOut) {
      this.hunt.end();
      this.hunt.hideMark();
      this.warp.stop();
      this.koi.setPredator(Number.NaN, Number.NaN);
      this.rig.holder.removeFromParent();
      return;
    }
    this.scene.add(this.rig.holder);
    this.placeBeside();
    this.errand = null;
    this.isSitting = false;
    if (!this.motion.body.isInWater)
      this.lockTime = this.rig.play('excited', false, 0.15);
  }

  public placeBeside(): void {
    const inyo = this.inyo;
    const position = this.player.position;
    inyo.x = position.x;
    inyo.z = position.z;
    inyo.facing = this.player.facing;
    inyo.slowFacing = inyo.facing;
    inyo.vx = 0;
    inyo.vz = 0;
    const slot = this.slot(inyo.slowFacing);
    this.goal.reset();
    this.nav.region = this.nav.regionAt(inyo.x, inyo.z);
    const spot = this.goal.pick(slot.x, slot.y, inyo, true) ?? {
      x: slot.x,
      z: slot.y,
    };
    this.nav.clearSpot(spot);
    this.motion.place(spot.x, spot.z, inyo.facing, this.rig.height);
    this.isMoving = false;
    this.paceHeading = Number.NaN;
    this.isPivoting = false;
    this.pivotRate = 0;
    this.errand = null;
    this.idleTime = 0;
    this.pose();
    this.rig.resetBend();
    this.prints.reset();
  }

  public startle(point: THREE.Vector3, kind: ArrowKind): void {
    if (this.isOut) this.fear.startle(point, this.motion.body, kind);
  }

  public huntNearest(): boolean {
    if (!this.isOut || this.hunt.phase) return false;
    this.hunt.markNearest(this.inyo.x, this.inyo.z);
    return this.tryHunt();
  }

  public hideMark(): void {
    this.hunt.hideMark();
  }

  public endHunt(): void {
    this.hunt.end();
  }

  public tryHunt(): boolean {
    if (!this.isOut) return false;
    const result = this.hunt.toggle();
    if (result === 'started') {
      if (!this.standUp()) this.lockTime = 0;
      this.errand = null;
    }
    return result !== null;
  }

  public update(delta: number): void {
    if (!this.isOut || delta <= 0) return;
    this.fear.update(delta);
    const inyo = this.sense(delta);
    const body = this.motion.body;
    const distance = Math.hypot(inyo.x - body.x, inyo.z - body.z);
    const isOnGround = this.isOnGround();
    this.glideTime = this.player.isGliding
      ? SHIO.afterGlide
      : Math.max(0, this.glideTime - delta);
    this.goal.updateGrid(inyo, body, distance, isOnGround, delta);
    if (
      (this.glideTime > 0 &&
        !this.player.isGliding &&
        distance > SHIO.warpDistance) ||
      distance > SHIO.farWarp
    ) {
      this.hunt.end();
      this.placeBeside();
      this.warp.begin(this.rig.holder.position, false);
      this.warp.arrive();
    }
    const { range, nearRange } = SHIO.hunt;
    this.hunt.scan(
      delta,
      inyo,
      !this.player.isGliding,
      this.player.isBowOut ? range : nearRange,
    );
    body.look = 0;
    if (this.lockTime > 0) {
      this.lockTime -= delta;
      this.motion.brake();
      const current = this.rig.current;
      if (this.lockTime <= 0 && (current === 'excited' || current === 'sitUp'))
        this.rig.play('idle');
    } else if (this.hunt.phase) this.lockTime = this.hunt.update(delta, inyo);
    else if (!this.avoidDanger(delta)) this.follow(delta, distance, isOnGround);
    this.motion.update(delta, inyo);
    this.hunt.keepOff(delta);
    this.motion.ground(delta, this.rig.height, this.hunt.slope);
    this.koi.setPredator(
      body.isInWater ? body.x : Number.NaN,
      body.isInWater ? body.z : Number.NaN,
    );
    this.pose();
    this.rig.update(delta, body.look);
    this.warp.update(delta);
    this.prints.update(delta, body, this.rig.isMovingClip());
    this.hunt.poseCarried(delta);
    this.hunt.showMark(delta);
  }

  public destroy(): void {
    this.mark.destroy();
    this.warp.destroy();
    this.rig.destroy();
    this.events.destroy();
  }

  private sense(delta: number): InyoSense {
    const inyo = this.inyo;
    const position = this.player.position;
    if (!Number.isNaN(inyo.lastX)) {
      const vx = (position.x - inyo.lastX) / delta;
      const vz = (position.z - inyo.lastZ) / delta;
      if (Math.hypot(vx, vz) < Shio.SENSE_JUMP) {
        inyo.vx += (vx - inyo.vx) * Shio.SENSE_EASE;
        inyo.vz += (vz - inyo.vz) * Shio.SENSE_EASE;
      }
    }
    inyo.lastX = position.x;
    inyo.lastZ = position.z;
    inyo.x = position.x;
    inyo.y = position.y;
    inyo.z = position.z;
    inyo.speed = Math.hypot(inyo.vx, inyo.vz);
    inyo.facing =
      inyo.speed > Shio.TRAVEL_FACING
        ? Math.atan2(inyo.vx, inyo.vz)
        : this.player.facing;
    if (Number.isNaN(inyo.slowFacing)) inyo.slowFacing = inyo.facing;
    const step = SHIO.slotTurnRate * delta;
    inyo.slowFacing += THREE.MathUtils.clamp(
      shortestAngle(inyo.slowFacing, inyo.facing),
      -step,
      step,
    );
    return inyo;
  }

  private slot(facing: number): THREE.Vector2 {
    const inyo = this.inyo;
    const forwardX = Math.sin(facing);
    const forwardZ = Math.cos(facing);
    const { slotSpot } = this;
    for (const side of [SHIO.slotSide, -SHIO.slotSide]) {
      slotSpot.set(
        inyo.x - forwardX * SHIO.slotBack + forwardZ * side,
        inyo.z - forwardZ * SHIO.slotBack - forwardX * side,
      );
      if (!this.isLevel(slotSpot.x, slotSpot.y)) continue;
      const { x, z } = this.nav.clearOfProps(slotSpot.x, slotSpot.y);
      return slotSpot.set(x, z);
    }
    return slotSpot.set(inyo.x, inyo.z);
  }

  private isLevel(x: number, z: number): boolean {
    const { inyo, motion } = this;
    const drop =
      Math.min(0, motion.depth(x, z)) -
      Math.min(0, motion.depth(inyo.x, inyo.z));
    return Math.abs(drop) <= Shio.SLOT_LEVEL;
  }

  private isOnGround(): boolean {
    if (this.player.isGliding) return false;
    const inyo = this.inyo;
    const surface = Math.max(
      WATER.level,
      WATER.level - this.motion.depth(inyo.x, inyo.z),
    );
    return inyo.y - surface < SHIO.nav.onGround;
  }

  private avoidDanger(delta: number): boolean {
    const { fear, inyo, motion, nav } = this;
    const { body } = motion;
    if (body.isInWater) return false;
    fear.sense(body);
    if (fear.isFleeing) {
      if (this.standUp()) return true;
      this.errand = null;
      this.idleTime = 0;
      this.isPivoting = false;
      this.isMoving = true;
      this.paceHeading = Number.NaN;
      const away = fear.refuge(body);
      const isOpen = nav.nearestOpen(away.x, away.z, Shio.ESCAPE_SNAP);
      const { x, z } = isOpen ? nav.point : away;
      motion.chase(x, z, SHIO.maxSpeed, delta, fear.distanceLeft);
      this.rig.gait('run', body.speed, delta);
      return true;
    }
    if (!fear.blocks(Math.atan2(inyo.x - body.x, inyo.z - body.z)))
      return false;
    this.isMoving = false;
    this.errand = null;
    this.stand(delta);
    return true;
  }

  private follow(delta: number, distance: number, isOnGround: boolean): void {
    const inyo = this.inyo;
    const body = this.motion.body;
    if (this.stepAside.isDue && isOnGround && !body.isInWater) {
      this.keepOutOfFight(delta);
      return;
    }
    const slot = this.slot(inyo.slowFacing);
    const goal = this.goal.pick(slot.x, slot.y, inyo, isOnGround);
    if (!goal) {
      this.stand(delta);
      return;
    }
    const herSpeed = isOnGround ? inyo.speed : 0;
    const goalDistance = Math.hypot(goal.x - body.x, goal.z - body.z);
    const reach = Math.hypot(distance, inyo.y - body.y);
    const isNear = isOnGround && reach < SHIO.nearDistance;
    if (
      !this.isMoving &&
      !this.goal.isSettled &&
      ((herSpeed > SHIO.startSpeed && goalDistance > SHIO.startDistance) ||
        (isOnGround
          ? reach > SHIO.nearDistance + Shio.SET_OFF_EXTRA
          : goalDistance > SHIO.nearDistance))
    )
      this.isMoving = true;
    else if (
      this.isMoving &&
      herSpeed < Shio.SETTLE_SPEED &&
      (goalDistance < SHIO.stopDistance || isNear)
    )
      this.isMoving = false;

    if (!this.isMoving) {
      this.stand(delta);
      return;
    }
    if (this.standUp()) return;
    if (this.goal.shouldSettle(body, distance, isOnGround, delta)) {
      this.isMoving = false;
      this.stand(delta);
      return;
    }
    this.errand = null;
    this.idleTime = 0;
    this.isPivoting = false;
    const isFast =
      body.isInWater &&
      this.player.isSwimming &&
      inyo.speed > SHIO.fastSwim.above;
    body.diveWanted = isFast ? SHIO.fastSwim.depth : 0;
    const boost = isFast ? SHIO.fastSwim.boost : 1;
    if (
      isOnGround &&
      !this.nav.isOffGrid &&
      herSpeed > Shio.PACE_FROM &&
      distance < Shio.PACE_RANGE
    )
      this.pace(delta, boost);
    else {
      this.paceHeading = Number.NaN;
      this.motion.chase(
        goal.x,
        goal.z,
        THREE.MathUtils.clamp(
          herSpeed * boost + goalDistance * SHIO.catchUp,
          Shio.CATCH_UP_MIN,
          SHIO.maxSpeed,
        ),
        delta,
      );
    }
    const isUnder =
      isFast && body.diveDepth > SHIO.fastSwim.depth * Shio.FAST_DIVE_SHARE;
    this.rig.gait(
      !body.isInWater ? 'run' : isUnder ? 'dive' : 'swim',
      body.speed,
      delta,
    );
  }

  private keepOutOfFight(delta: number): void {
    const { inyo, motion, nav, stepAside } = this;
    const { body } = motion;
    const { goal } = stepAside;
    const { walk, hurry } = SHIO.aside;
    this.errand = null;
    this.isMoving =
      stepAside.update(body.x, body.z, delta) &&
      nav.nearestOpen(goal.x, goal.z, FIGHT_VIEW.snap);
    if (!this.isMoving) {
      this.stand(delta);
      return;
    }
    if (this.standUp()) return;
    this.idleTime = 0;
    this.isPivoting = false;
    this.paceHeading = Number.NaN;
    const { x, z } = nav.point;
    const left = Math.hypot(x - body.x, z - body.z);
    if (left < SHIO.stopDistance) {
      this.stand(delta);
      return;
    }
    motion.chase(
      x,
      z,
      THREE.MathUtils.clamp(
        inyo.speed + left * SHIO.catchUp,
        Shio.CATCH_UP_MIN,
        stepAside.isFar(body.x, body.z) ? hurry : walk,
      ),
      delta,
    );
    this.rig.gait('run', body.speed, delta);
  }

  private stand(delta: number): void {
    this.motion.body.diveWanted = 0;
    this.paceHeading = Number.NaN;
    this.goal.clearBlocked();
    this.idle(delta);
  }

  private pace(delta: number, boost: number): void {
    const inyo = this.inyo;
    const body = this.motion.body;
    const travel = Math.atan2(inyo.vx, inyo.vz);
    if (Number.isNaN(this.paceHeading)) this.paceHeading = travel;
    this.paceHeading +=
      shortestAngle(this.paceHeading, travel) *
      (1 - Math.exp(-delta * SHIO.headingFollow));
    const lineX = Math.sin(this.paceHeading);
    const lineZ = Math.cos(this.paceHeading);
    const slotX = inyo.x - lineX * SHIO.slotBack + lineZ * SHIO.slotSide;
    const slotZ = inyo.z - lineZ * SHIO.slotBack - lineX * SHIO.slotSide;
    const behind = (slotX - body.x) * lineX + (slotZ - body.z) * lineZ;
    const carrot = THREE.MathUtils.clamp(
      inyo.speed * Shio.CARROT_PER_SPEED,
      Shio.CARROT_MIN,
      Shio.CARROT_MAX,
    );
    let speed = THREE.MathUtils.clamp(
      inyo.speed * boost + behind * SHIO.catchUp,
      inyo.speed * Shio.PACE_LAG,
      SHIO.maxSpeed,
    );
    const ahead = (body.x - inyo.x) * lineX + (body.z - inyo.z) * lineZ;
    if (ahead > Shio.AHEAD_FROM && boost === 1)
      speed = Math.min(speed, inyo.speed * Shio.AHEAD_PACE);
    this.motion.chase(
      slotX + lineX * carrot,
      slotZ + lineZ * carrot,
      speed,
      delta,
      Math.max(0, behind) + carrot,
    );
  }

  private idle(delta: number): void {
    const inyo = this.inyo;
    const body = this.motion.body;
    this.motion.brake();
    this.idleTime += delta;
    if (this.isSitting) {
      if (this.rig.current === 'sitDown' && !this.rig.isPlaying)
        this.rig.play('sitIdle');
      body.look = this.motion.yawTo(inyo.x, inyo.z);
      return;
    }
    if (this.errand && !body.isInWater) {
      this.sniff(this.errand, delta);
      return;
    }
    const toInyo = this.motion.yawTo(inyo.x, inyo.z);
    body.look = toInyo;
    if (Math.abs(toInyo) > SHIO.pivotFrom) this.isPivoting = true;
    else if (Math.abs(toInyo) < Shio.PIVOT_DONE) this.isPivoting = false;
    const wanted = this.isPivoting
      ? THREE.MathUtils.clamp(
          toInyo * Shio.PIVOT_GAIN,
          -SHIO.pivotRate,
          SHIO.pivotRate,
        )
      : 0;
    const step = SHIO.pivotAccel * delta;
    this.pivotRate += THREE.MathUtils.clamp(
      wanted - this.pivotRate,
      -step,
      step,
    );
    if (Math.abs(this.pivotRate) > Shio.PIVOT_SPINNING) {
      body.yaw += this.pivotRate * delta;
      body.yawRate = 0;
      body.wantedYaw = body.yaw;
      body.headingX = Number.NaN;
      body.wantedSpeed =
        SHIO.turnWalk *
        (Shio.PIVOT_WALK_FLOOR +
          (1 - Shio.PIVOT_WALK_FLOOR) *
            Math.min(1, Math.abs(this.pivotRate) / SHIO.pivotRate));
      this.rig.gait(body.isInWater ? 'swim' : 'run', body.speed, delta);
      return;
    }
    if (body.isInWater) {
      this.rig.gait('swim', body.speed, delta, Shio.TREAD_RATE);
      return;
    }
    if (!this.motion.isStopped) return;
    if (this.rig.isMovingClip() || this.rig.current === 'excited')
      this.rig.play('idle', true, 0.4);
    if (this.idleTime > SHIO.sitAfter && this.rig.current === 'idle') {
      this.isSitting = true;
      this.rig.play('sitDown', false);
      return;
    }
    this.startErrand(delta);
  }

  private startErrand(delta: number): void {
    if (this.stepAside.isDue) return;
    const errands = SHIO.errands;
    if (Number.isNaN(this.errandIn)) this.errandIn = rollRange(errands.every);
    this.errandIn -= delta;
    if (this.errandIn > 0) return;
    this.errandIn = rollRange(errands.every);
    const inyo = this.inyo;
    const body = this.motion.body;
    for (let i = 0; i < Shio.ERRAND_TRIES; i++) {
      const angle = Math.random() * Math.PI * 2;
      const reach = rollRange(errands.range);
      const x = inyo.x + Math.sin(angle) * reach;
      const z = inyo.z + Math.cos(angle) * reach;
      if (
        Math.hypot(x - body.x, z - body.z) < Shio.ERRAND_NEAR ||
        this.motion.depth(x, z) > 0 ||
        !this.nav.isOpen(x, z) ||
        this.nav.isInProp(x, z)
      )
        continue;
      this.errand = {
        x,
        z,
        sniffTime: rollRange(errands.sniffTime),
        goTime: 0,
        isThere: false,
        isDown: false,
      };
      return;
    }
  }

  private sniff(errand: Errand, delta: number): void {
    const body = this.motion.body;
    body.look = 0;
    if (!errand.isThere) {
      errand.goTime += delta;
      if (
        Math.hypot(errand.x - body.x, errand.z - body.z) <
          Shio.ERRAND_REACHED ||
        errand.goTime > Shio.ERRAND_GIVE_UP ||
        body.stuckTime > Shio.ERRAND_STUCK
      )
        errand.isThere = true;
      else {
        this.motion.chase(errand.x, errand.z, SHIO.wanderSpeed, delta);
        this.rig.gait('run', body.speed, delta);
      }
      return;
    }
    this.motion.brake();
    if (!errand.isDown) {
      if (!this.motion.isStopped) return;
      errand.isDown = true;
      this.rig.play('eat', true, 0.4);
    }
    errand.sniffTime -= delta;
    if (errand.sniffTime > 0) return;
    this.errand = null;
    this.errandIn = rollRange(SHIO.errands.every);
    this.rig.play('idle', true, 0.4);
  }

  private standUp(): boolean {
    if (!this.isSitting) return false;
    this.isSitting = false;
    this.idleTime = 0;
    this.lockTime = this.rig.play('sitUp', false, 0.15);
    return true;
  }

  private pose(): void {
    const body = this.motion.body;
    const holder = this.rig.holder;
    holder.position.set(body.x, body.y, body.z);
    holder.rotation.y = body.yaw;
    holder.rotation.x = body.pitch;
  }
}
