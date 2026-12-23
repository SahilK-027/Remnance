import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import { HORSE } from '../../../Config/horse';
import { PLAYER } from '../../../Config/player';
import { WATER } from '../../../Config/water';
import type {
  HorseClip,
  HorseEvents,
  HorseFoot,
  HorseGait,
  HorseSetup,
  HorseTrick,
} from '../../../Types/horse';
import type { PlayerClip } from '../../../Types/player';
import type { HorseSave } from '../../../Types/save';
import EventEmitter from '../../Core/EventEmitter';
import type Input from '../../Core/Input';
import type InterpolatedBody from '../../Core/Physics/InterpolatedBody';
import type Physics from '../../Core/Physics/Physics';
import TurnBend from '../../Entities/Animals/TurnBend';
import type Player from '../../Entities/Player/Player';
import PlayerSwim from '../../Entities/Player/PlayerSwim';
import { shortestAngle } from '../../Utils/angle';
import HorseAnimation from './HorseAnimation';
import HorseCall from './HorseCall';
import HorseHooves from './HorseHooves';
import HorseLegs from './HorseLegs';
import HorsePath from './HorsePath';
import HorseRoam from './HorseRoam';
import HorseShore from './HorseShore';
import HorseStamina from './HorseStamina';

export default class Horse {
  private static readonly RIDER_CLIPS = {
    idle: 'rideIdle',
    lookAround: 'rideIdle',
    graze: 'rideIdle',
    walk: 'rideWalk',
    trot: 'rideTrot',
    gallop: 'rideGallop',
    swim: 'rideSwim',
    rear: 'rideRear',
    jump: 'rideJump',
  } as const satisfies Record<HorseClip, PlayerClip>;
  private static readonly START_DIRECTIONS = 12;
  private static readonly FACING_SPOT = 0.5;
  private static readonly ARRIVED = 0.25;
  private static readonly STOP_SPEED = 0.15;
  private static readonly SIDE = Math.PI / 2;

  private readonly physics: Physics;
  private readonly input: Input;
  private readonly player: Player;
  private readonly path: HorsePath;
  private readonly animation: HorseAnimation;
  private readonly stamina: HorseStamina;
  private readonly bend: TurnBend;
  private readonly call: HorseCall;
  private readonly roam: HorseRoam;
  private readonly shore: HorseShore;
  private readonly legs: HorseLegs;
  private readonly hooves: HorseHooves;
  private readonly feet: readonly HorseFoot[];
  private readonly body: InterpolatedBody;
  private readonly model: THREE.Object3D;
  private readonly seatBone: THREE.Object3D;
  private readonly seatOffset: THREE.Vector3; // seat in the bone's frame
  private readonly seatTurn: THREE.Quaternion; // rider rotation in the bone's frame
  private readonly seat: THREE.Vector3;
  private readonly seatRotation: THREE.Quaternion;
  private readonly centre: THREE.Vector3;
  private readonly spot: THREE.Vector3;
  private yaw: number;
  private turnSpeed: number;
  private gait: HorseGait;
  private lastPhase: number; // clip share at the last hoof check
  private readonly levelSpot: THREE.Vector3;
  private spread: number;
  private steepFor: number;
  private isLevelling: boolean;
  private stillFor: number;
  private trick: HorseTrick | null;
  private takeoffY: number;
  private landingY: number;
  private isMountPending: boolean;
  private isPlacementDue: boolean; // brought out, not yet put near Inyo
  private answerIn: number; // s until he answers the whistle, NaN when not called

  public readonly events: EventEmitter<HorseEvents>;
  public readonly group: THREE.Group;
  public isRiding: boolean;
  public isSwimming: boolean;
  public isOut: boolean; // equipped, so he is in the world
  public isAwake: boolean; // near enough to Inyo to move and be heard
  public speed: number;

  public constructor(setup: HorseSetup) {
    this.physics = setup.physics;
    this.input = setup.input;
    this.player = setup.player;
    this.path = new HorsePath(setup);
    this.events = new EventEmitter();
    this.group = new THREE.Group();
    this.model = setup.model.scene;
    this.animation = new HorseAnimation(this.model, setup.model.animations);
    this.stamina = new HorseStamina();
    this.bend = new TurnBend(this.model, HORSE.bend);
    this.legs = new HorseLegs(this.model);
    this.hooves = new HorseHooves(this.group, this.model);
    this.call = new HorseCall({
      player: setup.player,
      path: this.path,
      navGrid: setup.navGrid,
      camera: setup.camera,
    });
    this.roam = new HorseRoam(setup.player, this.path);
    this.shore = new HorseShore(setup.player, this.path, setup.navGrid);
    this.feet = HorseLegs.CHAINS.map(({ front, left }) => ({
      along: HORSE.feetSpan * front,
      side: HORSE.feetSide * left,
      ground: 0,
      lift: 0,
    }));
    this.seatBone = Horse.findSeatBone(this.model);
    this.seatOffset = new THREE.Vector3();
    this.seatTurn = new THREE.Quaternion();
    this.seat = new THREE.Vector3();
    this.seatRotation = new THREE.Quaternion();
    this.centre = new THREE.Vector3();
    this.spot = new THREE.Vector3();
    this.yaw = 0;
    this.turnSpeed = 0;
    this.gait = 'walk';
    this.lastPhase = 0;
    this.levelSpot = new THREE.Vector3();
    this.spread = 0;
    this.steepFor = 0;
    this.isLevelling = false;
    this.stillFor = 0;
    this.trick = null;
    this.takeoffY = 0;
    this.landingY = 0;
    this.isOut = setup.isOut;
    this.isMountPending = false;
    this.isPlacementDue = false;
    this.answerIn = NaN;
    this.isRiding = false;
    this.isSwimming = false;
    this.isAwake = false;
    this.speed = 0;

    this.setModel(setup.scene);
    this.setSeat();
    this.setPlacement(setup.save, setup.isOpen);
    this.body = this.createBody();
    this.showOut();
  }

  public get snapshot(): HorseSave {
    const { x, y, z } = this.group.position;
    return {
      x,
      y,
      z,
      yaw: this.yaw,
      isRiding: this.isRiding || this.isMountPending,
    };
  }

  public get canMount(): boolean {
    const { player } = this;
    return (
      this.isOut &&
      !this.isPlacementDue &&
      !this.isRiding &&
      !player.isCarried &&
      !player.isDowned &&
      (player.isGrounded || player.isSwimming) &&
      this.group.position.distanceTo(player.position) <= HORSE.interactRadius
    );
  }

  public get canCall(): boolean {
    const { player } = this;
    return (
      this.isOut &&
      !player.isCarried &&
      !player.isDowned &&
      !player.isGliding &&
      Number.isNaN(this.answerIn)
    );
  }

  public get isCallHintDue(): boolean {
    return (
      this.canCall &&
      !this.call.isActive &&
      this.player.isGrounded &&
      this.group.position.distanceTo(this.player.position) > HORSE.call.hintPast
    );
  }

  public get canDismount(): boolean {
    return this.isRiding && !this.trick;
  }

  public get isPromptDue(): boolean {
    return this.canDismount && this.stillFor >= HORSE.promptAfter;
  }

  public get isGalloping(): boolean {
    return this.isRiding && this.gait === 'gallop' && this.speed > 0;
  }

  public get isJumping(): boolean {
    return this.isRiding && this.trick === 'jump';
  }

  public get isResting(): boolean {
    return this.animation.isResting;
  }

  public get staminaFraction(): number {
    return this.stamina.fraction;
  }

  public get isExhausted(): boolean {
    return this.stamina.isExhausted;
  }

  public waitAt({ x, z, yaw }: { x: number; z: number; yaw: number }): void {
    this.yaw = yaw;
    this.group.position.set(
      x,
      this.path.ground(x, z, this.player.position.y),
      z,
    );
    this.group.rotation.y = yaw;
    this.syncBody();
  }

  public setOut(isOut: boolean): void {
    if (isOut === this.isOut) return;
    this.release();
    this.isOut = isOut;
    this.isMountPending = false;
    this.isPlacementDue = isOut;
    this.isSwimming = false;
    this.suspend();
    this.roam.stop();
    this.shore.stop();
    this.hooves.reset();
    this.showOut();
  }

  public whistle(): void {
    if (!this.canCall) return;
    this.answerIn = HORSE.call.answerAfter;
    this.events.emit('called');
  }

  public suspend(): void {
    this.answerIn = NaN;
    this.call.stop();
    this.speed = 0;
    this.isAwake = false;
  }

  public release(): void {
    if (this.isRiding) this.leave();
  }

  public rideFrom({ x, z, yaw }: { x: number; z: number; yaw: number }): void {
    const { position, rotation } = this.group;
    this.trick = null;
    this.isSwimming = false;
    this.isLevelling = false;
    this.speed = 0;
    this.turnSpeed = 0;
    this.yaw = yaw;
    position.set(x, this.path.ground(x, z, this.player.position.y), z);
    rotation.set(0, yaw, 0);
    this.setCentre();
    this.body.body.setTranslation(this.centre, true);
    this.stamina.refill();
    if (this.isRiding) this.carryPlayer();
    else this.mount();
  }

  public interact(): boolean {
    if (this.isRiding) {
      this.dismount();
      return true;
    }
    if (!this.canMount) return false;
    this.mount();
    return true;
  }

  public standSpot(): THREE.Vector3 {
    const { side, back } = HORSE.dismount;
    const { position } = this.group;
    const { path, spot, yaw } = this;
    const hasSpot =
      path.standSpot(position, yaw + Horse.SIDE, side, spot) ||
      path.standSpot(position, yaw - Horse.SIDE, side, spot) ||
      path.standSpot(position, yaw + Math.PI, back, spot) ||
      (this.isSwimming &&
        (path.swimSpot(position, yaw + Horse.SIDE, side, spot) ||
          path.swimSpot(position, yaw - Horse.SIDE, side, spot) ||
          path.swimSpot(position, yaw + Math.PI, back, spot)));
    if (hasSpot) return spot;
    spot.copy(position);
    if (this.isSwimming) spot.y = PlayerSwim.restFeetY();
    return spot;
  }

  public update(delta: number, cameraYaw: number): void {
    if (!this.isOut) return;
    if (this.isPlacementDue) this.placeNear();
    if (this.isMountPending) {
      this.isMountPending = false;
      this.mount();
    }
    this.answer(delta);
    this.stamina.update(delta, this.isGalloping);
    const isNear =
      this.group.position.distanceTo(this.player.position) <
      HORSE.animateWithin;
    this.isAwake = this.isRiding || isNear || this.call.isActive;
    if (!this.isAwake) {
      this.landUnseen();
      return;
    }

    if (this.isRiding && this.player.isDowned) this.leave();
    if (this.isRiding) this.drive(delta, cameraYaw);
    else if (this.call.isActive) this.come(delta);
    else this.loiter(delta);
    if (this.isRiding || this.call.isActive) {
      this.roam.stop();
      this.shore.stop();
    }
    this.stillFor =
      this.isRiding && this.speed === 0 ? this.stillFor + delta : 0;
    this.settle(delta);
    this.animate(delta);
    this.syncBody();
    if (!this.isRiding) return;
    this.player.restStamina(delta);
    this.carryPlayer();
  }

  public destroy(): void {
    this.physics.removeBody(this.body);
    this.animation.destroy();
    this.group.removeFromParent();
    this.events.destroy();
  }

  private answer(delta: number): void {
    if (this.player.isCarried || this.player.isDowned) {
      this.answerIn = NaN;
      this.call.stop();
      return;
    }
    if (Number.isNaN(this.answerIn)) return;
    this.answerIn -= delta;
    if (this.answerIn > 0) return;
    this.answerIn = NaN;
    const { position } = this.group;
    this.spot.copy(position);
    const isComing = this.call.start(this.spot);
    this.moveTo(this.spot);
    this.events.emit(isComing ? 'answered' : 'unreachable');
  }

  private come(delta: number): void {
    const { gallopPast, easeRate } = HORSE.call;
    const { spot } = this;
    spot.copy(this.group.position);
    const course = this.call.follow(delta, spot);
    this.moveTo(spot);
    if (!course) {
      this.steer(this.yaw, 0, delta);
      return;
    }
    const top = this.topSpeed(course.distance > gallopPast, false);
    const ease = Math.max(1, course.distance * easeRate);
    this.steer(course.yaw, Math.min(top, ease), delta);
  }

  private loiter(delta: number): void {
    const { spread } = HORSE.levelOff;
    if (this.isSwimming) this.shore.start();
    if (this.shore.isActive) {
      this.roam.stop();
      this.comeAshore(delta);
      return;
    }
    if (this.isLevelling || this.spread > spread) {
      this.roam.stop();
      this.levelOff(delta);
      return;
    }
    const { turn, speed, creep, ease } = HORSE.roam;
    const { position } = this.group;
    const isSettled = this.animation.current === 'idle';
    const course = this.roam.follow(delta, position, this.yaw, isSettled);
    if (!course) {
      this.levelOff(delta);
      return;
    }
    const off = shortestAngle(this.yaw, course.yaw);
    const slowing = Math.sqrt(2 * ease * course.distance);
    const isWalking = course.distance > 0 && Math.abs(off) < 1;
    const top = isWalking ? THREE.MathUtils.clamp(slowing, creep, speed) : 0;
    const step = THREE.MathUtils.clamp(off, -turn, turn);
    this.steer(this.yaw + step, top, delta, ease);
  }

  private comeAshore(delta: number): void {
    const { easeRate, speed } = HORSE.shore;
    const course = this.shore.follow(delta, this.group.position);
    if (!course) {
      this.steer(this.yaw, 0, delta);
      return;
    }
    const top = this.isSwimming ? HORSE.speed.swim : speed;
    const ease = Math.max(HORSE.roam.creep, course.distance * easeRate);
    this.steer(course.yaw, Math.min(top, ease), delta);
  }

  private landUnseen(): void {
    if (!this.isSwimming) return;
    this.isSwimming = false;
    this.spot.copy(this.group.position);
    if (this.shore.land(this.spot)) this.moveTo(this.spot);
  }

  private moveTo(spot: THREE.Vector3): void {
    const { position, rotation } = this.group;
    if (position.equals(spot)) return;
    position.copy(spot);
    const { x, z } = this.player.position;
    this.yaw = Math.atan2(x - spot.x, z - spot.z);
    rotation.set(0, this.yaw, 0);
    this.speed = 0;
    this.turnSpeed = 0;
    this.isLevelling = false;
    this.setCentre();
    this.body.body.setTranslation(this.centre, true);
  }

  private mount(): void {
    this.isRiding = true;
    this.answerIn = NaN;
    this.call.stop();
    this.speed = 0;
    this.player.mount();
    this.carryPlayer();
    this.events.emit('mounted');
  }

  private dismount(): void {
    if (this.canDismount) this.leave();
  }

  private leave(): void {
    const spot = this.standSpot();
    this.isRiding = false;
    this.trick = null;
    this.speed = 0;
    const isDeep =
      this.isSwimming &&
      this.path.depth(spot.x, spot.z) >= PLAYER.swim.minDepth;
    this.player.dismount(spot, this.yaw, isDeep);
    this.events.emit('dismounted');
  }

  private startTrick(): void {
    const { position } = this.group;
    const { minSpeed, distance } = HORSE.jump;
    const { path, yaw } = this;
    if (this.isSwimming || path.depth(position.x, position.z) > HORSE.wadeDepth)
      return;
    const isJump = this.speed >= minSpeed && path.canJump(position, yaw);
    this.trick = isJump ? 'jump' : 'rear';
    this.lastPhase = 0;
    this.animation.perform(this.trick);
    if (isJump) {
      const x = position.x + Math.sin(yaw) * distance;
      const z = position.z + Math.cos(yaw) * distance;
      this.takeoffY = position.y;
      this.landingY = path.ground(x, z, position.y);
      return;
    }
    this.events.emit('reared');
  }

  private driveTrick(delta: number): void {
    const { position } = this.group;
    this.turn(0, delta);
    if (this.trick === 'jump') {
      const { acceleration } = HORSE.jump;
      this.speed = Math.min(
        HORSE.speed.gallop,
        this.speed + acceleration * delta,
      );
      position.x += Math.sin(this.yaw) * this.speed * delta;
      position.z += Math.cos(this.yaw) * this.speed * delta;
      return;
    }
    this.speed = Math.max(0, this.speed - HORSE.rearBraking * delta);
    if (this.speed > 0) this.advance(delta);
  }

  private drive(delta: number, cameraYaw: number): void {
    const { input } = this;
    if (!this.trick && !this.player.isControlLocked && input.wasPressed('jump'))
      this.startTrick();
    if (this.trick) {
      this.driveTrick(delta);
      return;
    }
    const isLocked = this.player.isControlLocked;
    const side = Number(input.isHeld('left')) - Number(input.isHeld('right'));
    const ahead =
      Number(input.isHeld('forward')) - Number(input.isHeld('backward'));
    const isSteering = !isLocked && (side !== 0 || ahead !== 0);
    if (!isSteering) {
      this.levelOff(delta);
      return;
    }
    this.steepFor = 0;
    this.isLevelling = false;
    const wantedYaw = Math.atan2(side, ahead) + cameraYaw;
    this.steer(
      wantedYaw,
      this.topSpeed(input.isHeld('sprint'), this.stamina.isExhausted),
      delta,
    );
  }

  private levelOff(delta: number): void {
    const { spread, delay, speed, giveUp } = HORSE.levelOff;
    const { position } = this.group;
    const isSteep = !this.isSwimming && this.spread > spread;
    if (!isSteep && !this.isLevelling) this.steepFor = 0;
    else this.steepFor += delta;

    if (isSteep && !this.isLevelling && this.steepFor >= delay) {
      this.isLevelling =
        this.steepFor < giveUp &&
        this.path.findLevel(position, this.yaw, this.levelSpot);
      if (!this.isLevelling) this.steepFor = giveUp;
    }
    const x = this.levelSpot.x - position.x;
    const z = this.levelSpot.z - position.z;
    if (Math.hypot(x, z) < Horse.ARRIVED || this.steepFor >= giveUp)
      this.isLevelling = false;
    const heading = this.isLevelling ? Math.atan2(x, z) : this.yaw;
    const isFacing =
      Math.abs(shortestAngle(this.yaw, heading)) < Horse.FACING_SPOT;
    const top = this.isLevelling && isFacing ? speed : 0;
    const ease = this.speed > HORSE.roam.speed ? Infinity : HORSE.roam.ease;
    this.steer(heading, top, delta, ease);
  }

  private steer(
    wantedYaw: number,
    top: number,
    delta: number,
    ease = Infinity,
  ): void {
    const off = shortestAngle(this.yaw, wantedYaw);
    const sharp = THREE.MathUtils.clamp((Math.abs(off) - 0.7) / 1.2, 0, 1);
    const wantedSpeed = THREE.MathUtils.lerp(
      top,
      Math.min(top, HORSE.speed.turning),
      sharp,
    );

    this.turn(off, delta);
    const rate = wantedSpeed > this.speed ? HORSE.acceleration : HORSE.braking;
    const change = Math.min(rate, ease) * delta;
    this.speed += THREE.MathUtils.clamp(
      wantedSpeed - this.speed,
      -change,
      change,
    );
    if (top === 0 && this.speed < Horse.STOP_SPEED) this.speed = 0;
    if (this.speed > 0) this.advance(delta);
  }

  private topSpeed(isSprinting: boolean, isTired: boolean): number {
    const { trot, gallop, swim, wade } = HORSE.speed;
    if (this.isSwimming) return swim;
    const { x, z } = this.group.position;
    const top = isSprinting && !isTired ? gallop : trot;
    return this.path.depth(x, z) > HORSE.wadeDepth ? Math.min(top, wade) : top;
  }

  private turn(off: number, delta: number): void {
    const { slow, fast } = HORSE.turnRate;
    const share = Math.min(1, this.speed / HORSE.speed.gallop);
    const limit = THREE.MathUtils.lerp(slow, fast, share);
    const wanted = THREE.MathUtils.clamp(off * 5, -limit, limit);
    this.turnSpeed +=
      (wanted - this.turnSpeed) * (1 - Math.exp(-HORSE.turnEase * delta));
    this.yaw += this.turnSpeed * delta;
  }

  private advance(delta: number): void {
    const { detours, minClear } = HORSE.path;
    const { position } = this.group;
    const step = this.speed * delta;
    const stopping = (this.speed * this.speed) / (2 * HORSE.braking);
    for (const detour of detours) {
      const heading = this.yaw + detour;
      const clear = this.path.clearance(
        position,
        heading,
        stopping + step + minClear,
      );
      if (clear < step + minClear) continue;
      const safe = Math.sqrt(2 * HORSE.braking * clear);
      this.speed = Math.min(this.speed, safe);
      position.x += Math.sin(heading) * this.speed * delta;
      position.z += Math.cos(heading) * this.speed * delta;
      if (detour !== 0) {
        this.yaw += detour * Math.min(1, delta * 3);
      }
      return;
    }
    this.speed = 0;
  }

  private settle(delta: number): void {
    const { position, rotation } = this.group;
    const { feetSpan, floatDepth, heightRate, settleRate, maxPitch, lean } =
      HORSE;
    const floor = WATER.level - floatDepth;
    const middle = this.path.ground(position.x, position.z, position.y);
    const isJumping = this.trick === 'jump';
    const isSwimming = !isJumping && middle < floor;
    if (isSwimming && !this.isSwimming) this.events.emit('plunged', this.speed);
    this.isSwimming = isSwimming;
    this.setFooting(floor);
    const { feet } = this;
    const rise = feet.reduce(
      (sum, { ground, along }) => sum + ground * Math.sign(along),
      0,
    );
    const share = 1 - Math.exp(-settleRate * delta);
    const pitch = isJumping
      ? 0
      : THREE.MathUtils.clamp(
          -Math.atan2(rise / 2, feetSpan * 2),
          -maxPitch,
          maxPitch,
        );
    const roll = -this.turnSpeed * this.speed * lean;
    rotation.y = this.yaw;
    rotation.x += (pitch - rotation.x) * share;
    rotation.z += (roll - rotation.z) * share;

    const tip = Math.sin(rotation.x);
    let lowest = Infinity;
    let highest = -Infinity;
    for (const foot of feet) {
      foot.ground += foot.along * tip;
      lowest = Math.min(lowest, foot.ground);
      highest = Math.max(highest, foot.ground);
    }
    const height = isJumping
      ? THREE.MathUtils.lerp(this.takeoffY, this.landingY, this.animation.phase)
      : lowest + Math.max(0, highest - lowest - HORSE.maxLift) / 2;
    position.y += (height - position.y) * (1 - Math.exp(-heightRate * delta));
    for (const foot of feet) {
      const lift = isJumping ? 0 : Math.max(0, foot.ground - height);
      foot.lift += (lift - foot.lift) * share;
    }
  }

  private setFooting(floor: number): void {
    const { x, y, z } = this.group.position;
    const sin = Math.sin(this.yaw);
    const cos = Math.cos(this.yaw);
    let lowest = Infinity;
    let highest = -Infinity;
    for (const foot of this.feet) {
      const { along, side } = foot;
      const ground = this.path.ground(
        x + sin * along + cos * side,
        z + cos * along - sin * side,
        y,
      );
      foot.ground = Math.max(ground, floor);
      lowest = Math.min(lowest, foot.ground);
      highest = Math.max(highest, foot.ground);
    }
    this.spread = highest - lowest;
  }

  private animate(delta: number): void {
    const { animation } = this;
    if (this.trick && animation.isTrickDone) {
      this.lastPhase = HORSE.tricks[this.trick].exitPhase;
      this.trick = null;
    }
    if (this.trick) this.gait = this.trick === 'jump' ? 'gallop' : 'walk';
    else if (this.isSwimming) {
      this.gait = 'swim';
      animation.move('swim', this.speed);
    } else if (this.speed > 0 || Math.abs(this.turnSpeed) > 0.4) {
      this.gait = this.wantedGait();
      animation.move(this.gait, Math.max(this.speed, 1));
    } else {
      this.gait = 'walk';
      animation.rest(delta, !this.isRiding);
    }
    this.legs.release();
    animation.update(delta);
    this.bend.update(delta, this.yaw, this.lookAngle());
    this.legs.lift(this.feet);
    this.stepHooves();
    this.printHooves(delta);
  }

  private lookAngle(): number {
    const isFree = !this.isRiding && this.animation.current === 'idle';
    return isFree ? this.roam.lookAngle(this.group.position, this.yaw) : 0;
  }

  private wantedGait(): HorseGait {
    const { walkBelow, trotBelow, gaitMargin } = HORSE;
    const isPastTrot = this.gait === 'gallop' ? -gaitMargin : gaitMargin;
    if (this.speed > trotBelow + isPastTrot) return 'gallop';
    const isPastWalk = this.gait === 'walk' ? gaitMargin : -gaitMargin;
    return this.speed > walkBelow + isPastWalk ? 'trot' : 'walk';
  }

  private stepHooves(): void {
    const { phase, isResting } = this.animation;
    const last = this.lastPhase;
    this.lastPhase = phase;
    if (isResting) return;
    const { x, y, z } = this.group.position;
    const { beats } = this.trick
      ? HORSE.tricks[this.trick]
      : HORSE.gaits[this.gait];
    for (const beat of beats) {
      const hasLanded =
        phase >= last
          ? beat > last && beat <= phase
          : beat > last || beat <= phase;
      if (hasLanded) {
        const strength = this.trick
          ? 1
          : Math.min(1, 0.35 + this.speed / HORSE.speed.gallop);
        this.events.emit('hoof', { x, y, z, strength });
        if (this.trick !== 'jump') continue;
        const [takeoff, landing] = beats;
        if (beat === takeoff) this.events.emit('jumped');
        else if (beat === landing) this.events.emit('landed');
      }
    }
  }

  private printHooves(delta: number): void {
    if (this.isSwimming) {
      this.hooves.reset();
      return;
    }
    this.hooves.update(delta, this.speed, this.feet, (print) => {
      this.events.emit('printed', print);
    });
  }

  private carryPlayer(): void {
    const { seatBone, seat, seatRotation } = this;
    this.group.updateMatrixWorld(true);
    seat.copy(this.seatOffset).applyMatrix4(seatBone.matrixWorld);
    seatBone.getWorldQuaternion(seatRotation).multiply(this.seatTurn);
    const { current, isResting, phase, restSeconds } = this.animation;
    this.player.ride(
      seat,
      seatRotation,
      this.yaw,
      Horse.RIDER_CLIPS[current],
      isResting ? (restSeconds / HORSE.riderRestCycle) % 1 : phase,
    );
  }

  private setSeat(): void {
    this.group.updateMatrixWorld(true);
    const toBone = this.seatBone.matrixWorld.clone().invert();
    this.seatOffset.fromArray(HORSE.seat).applyMatrix4(toBone);
    this.seatBone.getWorldQuaternion(this.seatTurn).invert();
  }

  private setModel(scene: THREE.Scene): void {
    this.group.rotation.order = 'YXZ';
    this.model.scale.setScalar(HORSE.scale);
    this.group.add(this.model);
    scene.add(this.group);
    this.model.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      child.castShadow = true;
      child.receiveShadow = true;
      child.frustumCulled = false;
    });
  }

  private showOut(): void {
    const isShown = this.isOut && !this.isPlacementDue;
    this.group.visible = isShown;
    this.body.body.setEnabled(isShown);
  }

  private placeNear(): void {
    const { group, player } = this;
    this.isPlacementDue = false;
    if (group.position.distanceTo(player.position) > HORSE.call.reach) {
      this.setStart();
      this.setCentre();
      this.body.body.setTranslation(this.centre, true);
    }
    this.showOut();
  }

  private setPlacement(
    save: HorseSave | null,
    isOpen: HorseSetup['isOpen'],
  ): void {
    if (!save || !isOpen(save.x, save.z)) {
      this.setStart();
      return;
    }
    this.yaw = save.yaw;
    this.group.position.set(save.x, save.y, save.z);
    this.group.rotation.y = save.yaw;
    this.isMountPending = this.isOut && save.isRiding;
  }

  private setStart(): void {
    const { position } = this.player;
    const { startDistance } = HORSE;
    this.yaw = this.player.facing;
    for (let ring = 1; ring <= 4; ring++) {
      for (let i = 0; i < Horse.START_DIRECTIONS; i++) {
        const angle =
          this.yaw + Horse.SIDE + (i / Horse.START_DIRECTIONS) * Math.PI * 2;
        const x = position.x + Math.sin(angle) * startDistance * ring;
        const z = position.z + Math.cos(angle) * startDistance * ring;
        const y = this.path.ground(x, z, position.y);
        if (y < WATER.level + 0.1) continue;
        this.group.position.set(x, y, z);
        const isOpen = [0, 1, 2, 3].every(
          (quarter) =>
            this.path.clearance(
              this.group.position,
              this.yaw + quarter * Horse.SIDE,
              1,
            ) >= 1,
        );
        if (isOpen) {
          this.group.rotation.y = this.yaw;
          return;
        }
      }
    }
    const x = position.x + Math.sin(this.yaw + Horse.SIDE) * startDistance;
    const z = position.z + Math.cos(this.yaw + Horse.SIDE) * startDistance;
    if (this.path.depth(x, z) > HORSE.floatDepth)
      this.group.position.set(x, WATER.level - HORSE.floatDepth, z);
    else this.group.position.copy(position);
    this.group.rotation.y = this.yaw;
  }

  private syncBody(): void {
    this.setCentre();
    this.body.body.setNextKinematicTranslation(this.centre);
    this.body.body.setNextKinematicRotation(this.group.quaternion);
  }

  private setCentre(): void {
    this.centre
      .set(0, HORSE.body.centre, 0)
      .applyQuaternion(this.group.quaternion)
      .add(this.group.position);
  }

  private createBody(): InterpolatedBody {
    this.setCentre();
    const { x, y, z } = this.centre;
    const body = this.physics.addBody(
      RAPIER.RigidBodyDesc.kinematicPositionBased()
        .setTranslation(x, y, z)
        .setRotation(this.group.quaternion),
    );
    if (!body || !this.physics.world) {
      throw new Error('The horse needs a loaded physics world');
    }
    const { width, height, length } = HORSE.body;
    this.physics.world.createCollider(
      RAPIER.ColliderDesc.cuboid(width / 2, height / 2, length / 2),
      body.body,
    );
    return body;
  }

  private static findSeatBone(model: THREE.Object3D): THREE.Object3D {
    const bone = model.getObjectByName(HORSE.seatBone);
    if (!bone) throw new Error('The horse has no seat bone');
    return bone;
  }
}
