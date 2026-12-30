import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import { PET_DEFENCE } from '../../../Config/petDefence';
import { WATER } from '../../../Config/water';
import type { ArrowKind } from '../../../Types/archery';
import type {
  MountAttackConfig,
  MountClip,
  MountConfig,
  MountCourse,
  MountEvents,
  MountFoot,
  MountGait,
  MountHealth,
  MountSetup,
  MountTrick,
} from '../../../Types/mount';
import type { FoeHolder } from '../../../Types/petDefence';
import type { PetLead } from '../../../Types/pets';
import type { PlayerClip } from '../../../Types/player';
import type { MountSave } from '../../../Types/save';
import type { FoeSpot, WolfShield } from '../../../Types/wolves';
import EventEmitter from '../../Core/EventEmitter';
import type Input from '../../Core/Input';
import type InterpolatedBody from '../../Core/Physics/InterpolatedBody';
import type Physics from '../../Core/Physics/Physics';
import DangerSense from '../../Entities/Animals/DangerSense';
import FootPrints from '../../Entities/Animals/FootPrints';
import TurnBend from '../../Entities/Animals/TurnBend';
import HurtFlash from '../../Entities/HurtFlash';
import type Player from '../../Entities/Player/Player';
import PlayerSwim from '../../Entities/Player/PlayerSwim';
import { shortestAngle } from '../../Utils/angle';
import { convert, isLit } from '../../Utils/shading';
import { houseAt } from '../../World/Villages/houseAt';
import StepAside from '../FightView/StepAside';
import type PulledFoe from '../PetDefence/PulledFoe';
import ModelWarp from '../Warp/ModelWarp';
import MountAnimation from './MountAnimation';
import MountCall from './MountCall';
import MountCombat from './MountCombat';
import MountFollow from './MountFollow';
import MountGuard from './MountGuard';
import MountLegs from './MountLegs';
import MountPath from './MountPath';
import MountRoam from './MountRoam';
import MountShore from './MountShore';
import MountStamina from './MountStamina';

export default class Mount {
  private static readonly WEDGE_TIME = 0.6; // held between rocks this long before he may turn free through them
  private static readonly RIDER_CLIPS = {
    idle: 'rideIdle',
    lookAround: 'rideIdle',
    graze: 'rideIdle',
    sit: 'rideIdle',
    walk: 'rideWalk',
    trot: 'rideTrot',
    gallop: 'rideGallop',
    swim: 'rideSwim',
    rear: 'rideRear',
    jump: 'rideJump',
    attackStand: 'rideIdle',
    attackTrot: 'rideTrot',
    attackGallop: 'rideGallop',
    knockDown: 'rideIdle',
  } as const satisfies Record<MountClip, PlayerClip>;
  private static readonly LEVEL = 3; // above or below her a spot beside her is sought first
  private static readonly START_DIRECTIONS = 12;
  private static readonly START_RINGS = { near: 4, wide: 10 }; // start distances out from her a spot is sought
  private static readonly FACING_SPOT = 0.5;
  private static readonly ARRIVED = 0.25;
  private static readonly STOP_SPEED = 0.15;
  private static readonly SIDE = Math.PI / 2;
  private static readonly BESIDE_TRIES = 12;
  private static readonly BESIDE_TURN = Math.PI / 6;
  private static readonly OPEN_ROOM = 4; // clear dry ground wanted ahead when he runs off scared or out of a fight
  private static readonly OPEN_TURNS = [0, 0.6, -0.6, 1.2, -1.2]; // off the wanted way, tried in turn

  private readonly config: MountConfig;
  private readonly physics: Physics;
  private readonly input: Input;
  private readonly player: Player;
  private readonly leader: PetLead;
  private readonly path: MountPath;
  private readonly animation: MountAnimation;
  private readonly stamina: MountStamina;
  private readonly combat: MountCombat | null;
  private readonly findFoe: MountSetup['findFoe'];
  private foe: FoeSpot | null; // the wolf the next attack goes for
  private isLocked: boolean; // near enough for that attack to land
  private readonly bend: TurnBend;
  private readonly call: MountCall;
  private readonly follow: MountFollow | null; // null for one who waits to be called
  private readonly warp: ModelWarp | null;
  private readonly hurtFlash: HurtFlash | null; // null for one who cannot be bitten
  private readonly stepAside: StepAside;
  private readonly guard: MountGuard | null; // null for one who does not fight for her
  private guardBites: number; // taken while he holds an enemy
  private readonly roam: MountRoam;
  private readonly shore: MountShore;
  private readonly fear: DangerSense;
  private readonly legs: MountLegs;
  private readonly prints: FootPrints;
  private readonly feet: readonly MountFoot[];
  private readonly body: InterpolatedBody;
  private solid: RAPIER.Collider | null; // removed while he is put away, a body only switched off can stay solid
  private readonly model: THREE.Object3D;
  private readonly materials: Map<THREE.Material, THREE.Material>; // model material → its Standard copy
  private readonly seatBone: THREE.Object3D;
  private readonly seatOffset: THREE.Vector3; // seat in the bone's frame
  private readonly seatTurn: THREE.Quaternion; // rider rotation in the bone's frame
  private readonly seat: THREE.Vector3;
  private readonly steadySeat: THREE.Vector3; // where the seat is before the clips move it
  private readonly seatRotation: THREE.Quaternion;
  private readonly centre: THREE.Vector3;
  private readonly spot: THREE.Vector3;
  private yaw: number;
  private pace: number; // speed he is heading for
  private turnSpeed: number;
  private readonly clearSpot: THREE.Vector2; // x and z where he last stood free of every rock
  private clearYaw: number;
  private isClear: boolean; // false after a jump or a rock loading in on him, then he may move until he is free
  private wedgedFor: number; // time held between rocks with no way to turn
  private gait: MountGait;
  private lastPhase: number; // clip share at the last step check
  private readonly levelSpot: THREE.Vector3;
  private spread: number;
  private steepFor: number;
  private isLevelling: boolean;
  private stillFor: number;
  private trick: MountTrick | null;
  private takeoffY: number;
  private landingY: number;
  private isMountPending: boolean;
  private isAvoidingDanger: boolean;
  private isSummoned: boolean; // whistled for in a fight, so he comes to her all the same
  private isPlacementDue: boolean; // brought out, not yet put near Inyo
  private answerIn: number; // time until he answers the whistle, NaN when not called

  public readonly events: EventEmitter<MountEvents>;
  public readonly group: THREE.Group;
  public isRiding: boolean;
  public isSwimming: boolean;
  public isOut: boolean; // equipped, so he is in the world
  public isAwake: boolean; // near enough to Inyo to move and be heard
  public speed: number;

  public constructor(setup: MountSetup) {
    const { config } = setup;
    this.config = config;
    this.physics = setup.physics;
    this.input = setup.input;
    this.player = setup.player;
    this.leader = setup.leader;
    this.path = new MountPath(setup);
    this.events = new EventEmitter();
    this.group = new THREE.Group();
    this.model = setup.model.scene;
    this.materials = new Map();
    this.animation = new MountAnimation(
      config,
      this.model,
      setup.model.animations,
    );
    this.stamina = new MountStamina(config.stamina);
    this.combat = config.combat && new MountCombat(config.combat);
    if (setup.save?.wounds) this.combat?.restore(setup.save.wounds);
    this.findFoe = setup.findFoe;
    this.foe = null;
    this.isLocked = false;
    this.bend = new TurnBend(this.model, config.bend);
    this.legs = new MountLegs(config, this.model);
    this.prints = new FootPrints(config, this.group, this.model);
    this.follow =
      config.follow &&
      new MountFollow(config.follow, setup.leader, setup.navGrid);
    this.call = new MountCall({
      follow: this.follow,
      config,
      leader: setup.leader,
      path: this.path,
      navGrid: setup.navGrid,
      camera: setup.camera,
    });
    this.stepAside = new StepAside(setup.fightView);
    this.guardBites = 0;
    this.guard = this.createGuard(setup.pulled);
    this.roam = new MountRoam(config, setup.leader, this.path);
    this.shore = new MountShore(config, setup.player, this.path, setup.navGrid);
    this.fear = new DangerSense(setup.fire, () => {
      this.events.emit('spooked');
    });
    this.feet = config.legs.map(({ front, left }) => ({
      along: config.feetSpan * front,
      side: config.feetSide * left,
      ground: 0,
      lift: 0,
    }));
    this.seatBone = this.findSeatBone();
    this.seatOffset = new THREE.Vector3();
    this.seatTurn = new THREE.Quaternion();
    this.seat = new THREE.Vector3();
    this.steadySeat = new THREE.Vector3();
    this.seatRotation = new THREE.Quaternion();
    this.centre = new THREE.Vector3();
    this.spot = new THREE.Vector3();
    this.yaw = 0;
    this.clearSpot = new THREE.Vector2();
    this.clearYaw = 0;
    this.isClear = false;
    this.wedgedFor = 0;
    this.pace = 0;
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
    this.isAvoidingDanger = false;
    this.isSummoned = false;
    this.isPlacementDue = false;
    this.answerIn = NaN;
    this.isRiding = false;
    this.isSwimming = false;
    this.isAwake = false;
    this.speed = 0;

    this.setModel(setup.scene);
    this.warp =
      config.follow &&
      new ModelWarp({
        scene: setup.scene,
        camera: setup.camera,
        group: this.group,
        model: this.model,
        length: config.body.length,
        pixelHeight: setup.pixelHeight,
      });
    this.hurtFlash = this.combat && new HurtFlash(this.model);
    this.setSeat();
    this.setPlacement(setup.save, setup.isOpen);
    this.body = this.createBody();
    this.solid = null;
    this.showOut();
  }

  public get name(): string {
    return this.config.name;
  }

  public get cameraDrop(): number {
    return this.config.cameraDrop;
  }

  public get cameraSeat(): THREE.Vector3 {
    return this.config.isCameraSteady ? this.steadySeat : this.seat;
  }

  public get snapshot(): MountSave {
    const { x, y, z } = this.group.position;
    return {
      x,
      y,
      z,
      yaw: this.yaw,
      isRiding: this.isRiding || this.isMountPending,
      ...(this.combat && { wounds: this.combat.wounds }),
    };
  }

  public get canMount(): boolean {
    const { player } = this;
    return (
      this.isOut &&
      !this.isPlacementDue &&
      !this.isRiding &&
      !this.isDowned &&
      !this.warp?.isGone &&
      !player.isCarried &&
      !player.isDowned &&
      (player.isGrounded || player.isSwimming) &&
      this.group.position.distanceTo(player.position) <=
        this.config.interactRadius
    );
  }

  public get isFollower(): boolean {
    return this.follow !== null;
  }

  public get isRidePromptDue(): boolean {
    return this.canMount && (this.follow?.isPromptDue ?? true);
  }

  public get canCall(): boolean {
    const { player } = this;
    return (
      this.isOut &&
      !this.isDowned &&
      !this.warp?.isActive &&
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
      this.group.position.distanceTo(this.player.position) >
        this.config.call.hintPast
    );
  }

  public get canDismount(): boolean {
    return this.isRiding && !this.trick;
  }

  public get isPromptDue(): boolean {
    return (
      this.canDismount &&
      !this.combat?.attack &&
      this.stillFor >= this.config.promptAfter
    );
  }

  public get isGalloping(): boolean {
    return this.isRiding && this.gait === 'gallop' && this.speed > 0;
  }

  public get isDowned(): boolean {
    return this.combat?.isDowned ?? false;
  }

  public get restLeft(): number {
    return this.isOut ? (this.combat?.restLeft ?? 0) : 0;
  }

  public get health(): MountHealth | null {
    if (!this.isOut || !this.combat) return null;
    const { health, most } = this.combat;
    return { health, most };
  }

  public get target(): FoeSpot | null {
    const canAttack = this.isRiding && !this.isDowned && !this.isSwimming;
    return canAttack && this.isLocked ? this.foe : null;
  }

  public get shield(): WolfShield | null {
    return this.isRiding ? this.combat : null;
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

  public waitBeside(
    { x, z, yaw }: { x: number; z: number; yaw: number },
    distance: number,
  ): void {
    const { path, spot } = this;
    for (let i = 0; i < Mount.BESIDE_TRIES; i++) {
      const turn = Math.ceil(i / 2) * (i % 2 === 0 ? 1 : -1);
      const side = yaw + Mount.SIDE + turn * Mount.BESIDE_TURN;
      const spotX = x + Math.sin(side) * distance;
      const spotZ = z + Math.cos(side) * distance;
      spot.set(spotX, path.ground(spotX, spotZ, this.player.position.y), spotZ);
      if (!path.isOpen(spot, yaw)) continue;
      this.waitAt({ x: spotX, z: spotZ, yaw });
      return;
    }
  }

  public setOut(isOut: boolean): void {
    if (isOut === this.isOut) return;
    this.release();
    this.combat?.putAway();
    this.warp?.stop();
    this.isOut = isOut;
    this.isMountPending = false;
    this.isPlacementDue = isOut;
    this.isSwimming = false;
    this.suspend();
    this.roam.stop();
    this.shore.stop();
    this.prints.reset();
    this.showOut();
  }

  public whistle(): void {
    if (!this.canCall) return;
    this.answerIn = this.config.call.answerAfter;
    this.events.emit('called');
  }

  public noteHit(blow: number): void {
    if (!this.isRiding) this.guard?.noteHit(blow);
  }

  public suspend(): void {
    this.guard?.stop();
    if (this.warp?.isActive) this.warp.stop();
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
    this.warp?.stop();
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
    this.combat?.reset();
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
    const { side, back } = this.config.dismount;
    const { position } = this.group;
    const { path, spot, yaw } = this;
    const hasSpot =
      path.standSpot(position, yaw + Mount.SIDE, side, spot) ||
      path.standSpot(position, yaw - Mount.SIDE, side, spot) ||
      path.standSpot(position, yaw + Math.PI, back, spot) ||
      (this.isSwimming &&
        (path.swimSpot(position, yaw + Mount.SIDE, side, spot) ||
          path.swimSpot(position, yaw - Mount.SIDE, side, spot) ||
          path.swimSpot(position, yaw + Math.PI, back, spot)));
    if (hasSpot) return spot;
    spot.copy(position);
    if (this.isSwimming) spot.y = PlayerSwim.restFeetY();
    return spot;
  }

  public startle(point: THREE.Vector3, kind: ArrowKind): void {
    if (this.isOut) this.fear.startle(point, this.group.position, kind);
  }

  public update(delta: number, cameraYaw: number): void {
    if (!this.isOut) return;
    this.fear.update(delta);
    if (this.isPlacementDue) this.placeNear();
    if (this.isMountPending) {
      this.isMountPending = false;
      this.mount();
    }
    this.watchFoes(delta);
    if (!this.stepAside.isDue) this.isSummoned = false;
    this.answer(delta);
    this.keepUp(delta);
    if (this.warp?.update(delta)) this.arrive(this.warp);
    this.stamina.update(delta, this.isGalloping);
    if (this.combat?.isJustBitten) this.events.emit('bitten');
    if (this.combat) {
      this.hurtFlash?.set(this.combat.flash);
      this.combat.update(delta);
    }
    const isNear =
      this.group.position.distanceTo(this.player.position) <
      this.config.animateWithin;
    this.isAwake = this.isRiding || isNear || this.call.isActive;
    if (!this.isAwake) {
      this.isAvoidingDanger = false;
      this.landUnseen();
      return;
    }

    if (this.isRiding && this.player.isDowned) this.leave();
    const isStill = this.isDowned || !!this.warp?.isGone;
    this.isAvoidingDanger =
      !isStill && !this.isRiding && !this.isSwimming && this.avoidDanger(delta);
    if (isStill) this.steer(this.yaw, 0, delta);
    else if (this.isRiding) this.drive(delta, cameraYaw);
    else if (this.isAvoidingDanger) this.roam.stop();
    else if (this.isKeptOut) this.keepOutOfFight(delta);
    else if (this.call.isActive) this.come(delta);
    else this.loiter(delta);
    if (this.isRiding || this.call.isActive) {
      this.roam.stop();
      this.shore.stop();
    }
    this.stillFor =
      this.isRiding && this.speed === 0 ? this.stillFor + delta : 0;
    this.keepOutOfRocks(delta);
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
    this.warp?.destroy();
    for (const material of this.materials.values()) material.dispose();
    this.group.removeFromParent();
    this.events.destroy();
  }

  private get isKeptOut(): boolean {
    const { aside } = this.config;
    if (!aside) return this.isGuarding;
    return (
      this.stepAside.isDue &&
      !this.isRiding &&
      !this.isSummoned &&
      !this.isSwimming &&
      this.group.position.distanceTo(this.player.position) < aside.within
    );
  }

  private get canGuard(): boolean {
    const { player } = this;
    return (
      this.isOut &&
      !this.isRiding &&
      !this.isDowned &&
      !this.isSwimming &&
      !this.isPlacementDue &&
      !this.warp?.isActive &&
      !player.isDowned &&
      !player.isCarried
    );
  }

  private get isGuarding(): boolean {
    const { guard } = this;
    if (!guard || !this.canGuard) return false;
    return guard.isBusy || !!this.combat?.attack;
  }

  private watchFoes(delta: number): void {
    if (this.canGuard) this.guard?.update(delta, !!this.combat?.attack);
    else this.guard?.stop();
  }

  private createGuard(pulled: PulledFoe): MountGuard | null {
    const { combat, config, player, group } = this;
    if (!combat || !config.guard) return null;
    return new MountGuard({
      config: config.guard,
      player,
      pulled,
      position: group.position,
      holder: this.createHolder(combat),
    });
  }

  private createHolder(combat: MountCombat): FoeHolder {
    const isAble = (): boolean =>
      this.isOut && !this.isRiding && !this.isDowned;
    const yaw = (): number => this.yaw;
    const speed = (): number => this.speed;
    const takeBite = (): boolean => {
      this.guardBites++;
      return (
        this.guardBites % PET_DEFENCE.hurtsEvery !== 0 || combat.takeBite()
      );
    };
    const { halfLength, gap } = combat;
    return {
      get isAble(): boolean {
        return isAble();
      },
      get yaw(): number {
        return yaw();
      },
      get speed(): number {
        return speed();
      },
      shield: { halfLength, gap, takeBite },
      place: (into) => {
        into.copy(this.group.position);
      },
      takeBite,
    };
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
    this.isSummoned = true;
    this.events.emit(this.setOff() ? 'answered' : 'unreachable');
  }

  private keepUp(delta: number): void {
    const { call, follow } = this;
    if (!follow) return;
    follow.track(delta);
    if (!this.canCall || this.isAvoidingDanger || this.isKeptOut) return;
    const { position } = this.group;
    switch (follow.next(delta, position, this.speed, call.isActive)) {
      case 'setOff':
        this.setOff();
        break;
      case 'warp':
        this.appearBeside();
        break;
      case 'stay':
        break;
    }
  }

  private appearBeside(): void {
    const { leader, spot } = this;
    const distance = this.group.position.distanceTo(leader.position);
    if (!this.findStart(spot, Mount.LEVEL) && !this.findStart(spot)) return;
    if (spot.distanceTo(leader.position) >= distance) return;
    this.call.stop();
    this.roam.stop();
    this.shore.stop();
    this.prints.reset();
    if (!this.warp) {
      this.moveTo(spot);
      return;
    }
    if (this.warp.begin(spot, this.call.isSeen(this.group.position)))
      this.arrive(this.warp);
  }

  private arrive(warp: ModelWarp): void {
    this.isSwimming = false;
    this.spot.copy(warp.target);
    this.moveTo(this.spot);
    warp.arrive();
  }

  private setOff(): boolean {
    this.spot.copy(this.group.position);
    const isComing = this.call.start(this.spot);
    this.moveTo(this.spot);
    return isComing;
  }

  private come(delta: number): void {
    const { gallopPast, easeRate } = this.config.call;
    const { spot } = this;
    spot.copy(this.group.position);
    const course = this.call.follow(delta, spot);
    this.moveTo(spot);
    if (!course) {
      this.steer(this.yaw, 0, delta);
      return;
    }
    if (this.follow) {
      this.runAlong(this.follow, course, delta);
      return;
    }
    const top = this.topSpeed(course.distance > gallopPast, false);
    const ease = Math.max(1, course.distance * easeRate);
    this.steer(course.yaw, Math.min(top, ease), delta);
  }

  private runAlong(
    follow: MountFollow,
    course: MountCourse,
    delta: number,
  ): void {
    const { config } = this;
    if (!config.follow) return;
    const { acceleration, speed } = config.follow;
    const limit = this.topSpeed(true, false);
    const top = limit === config.speed.gallop ? speed : limit;
    const wanted = follow.herSpeed + course.distance * config.call.easeRate;
    const least = course.distance > 0 ? 1 : 0;
    this.steer(
      course.yaw,
      THREE.MathUtils.clamp(wanted, least, top),
      delta,
      Infinity,
      acceleration,
    );
  }

  private avoidDanger(delta: number): boolean {
    const { fear } = this;
    const { x, z } = this.group.position;
    const { position } = this.leader;
    fear.sense(this.group.position);
    if (fear.isFleeing) {
      const slowing = Math.sqrt(2 * this.config.braking * fear.distanceLeft);
      const top = Math.min(this.topSpeed(true, false), slowing);
      this.steer(this.openYaw(fear.awayYaw), top, delta);
      return true;
    }
    if (!fear.blocks(Math.atan2(position.x - x, position.z - z))) return false;
    this.steer(fear.awayYaw + Math.PI, 0, delta);
    return true;
  }

  private keepOutOfFight(delta: number): void {
    this.call.stop();
    this.roam.stop();
    const { guard, combat } = this;
    if (guard && combat) this.defend(guard, combat, delta);
    else this.moveAside(delta);
  }

  private moveAside(delta: number): void {
    const { stepAside } = this;
    const { aside, roam } = this.config;
    const { x, z } = this.group.position;
    if (!aside || !stepAside.update(x, z, delta)) {
      this.steer(this.yaw, 0, delta, roam.ease);
      return;
    }
    const toX = stepAside.goal.x - x;
    const toZ = stepAside.goal.z - z;
    const slowing = Math.sqrt(2 * roam.ease * Math.hypot(toX, toZ));
    const pace = stepAside.isFar(x, z) ? aside.hurry : aside.walk;
    const yaw = this.openYaw(Math.atan2(toX, toZ));
    this.steer(yaw, Math.min(pace, slowing), delta, roam.ease);
  }

  private defend(guard: MountGuard, combat: MountCombat, delta: number): void {
    const { foe } = guard;
    this.foe = foe;
    if (combat.move) {
      this.driveAt(foe, combat, combat.move, combat.move.speed, delta);
      return;
    }
    if (!foe) {
      const { held } = guard;
      this.steer(held ? this.yawTo(held) : this.yaw, 0, delta);
      return;
    }
    const distance = this.distanceTo(foe);
    const toFoe = this.yawTo(foe);
    const side = shortestAngle(this.yaw, toFoe);
    if (combat.canLand(this.gait, distance, side, false)) {
      this.startAttack(combat);
      return;
    }
    const isFar = distance > guard.runFrom;
    this.steer(toFoe, this.topSpeed(isFar, false), delta);
  }

  private driveAt(
    foe: FoeSpot | null,
    combat: MountCombat,
    move: MountAttackConfig,
    top: number,
    delta: number,
    pastYaw = this.yaw,
  ): void {
    const toFoe = foe ? this.yawTo(foe) : this.yaw;
    const isPast =
      move.isToss && Math.abs(shortestAngle(this.yaw, toFoe)) > combat.arc;
    if (!foe || isPast) {
      this.steer(pastYaw, top, delta);
      return;
    }
    const gap = this.distanceTo(foe) - move.stop;
    const speed = move.stop > 0 ? THREE.MathUtils.clamp(gap * 4, 0, top) : top;
    this.steer(toFoe, speed, delta);
  }

  private openYaw(wanted: number): number {
    const { path } = this;
    const { position } = this.group;
    const room = Mount.OPEN_ROOM;
    const turn = Mount.OPEN_TURNS.find((off) => {
      const yaw = wanted + off;
      const x = position.x + Math.sin(yaw) * room;
      const z = position.z + Math.cos(yaw) * room;
      return (
        path.depth(x, z) <= this.config.wadeDepth &&
        path.clearance(position, yaw, room) >= room
      );
    });
    return wanted + (turn ?? 0);
  }

  private loiter(delta: number): void {
    const { spread } = this.config.levelOff;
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
    const { turn, speed, creep, ease } = this.config.roam;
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
    const { easeRate, speed } = this.config.shore;
    const course = this.shore.follow(delta, this.group.position);
    if (!course) {
      this.steer(this.yaw, 0, delta);
      return;
    }
    const top = this.isSwimming ? this.config.speed.swim : speed;
    const ease = Math.max(this.config.roam.creep, course.distance * easeRate);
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
    this.isClear = false;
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
    if (this.combat) this.combat.attack = null;
    this.speed = 0;
    this.player.dismount(spot, this.yaw);
    this.events.emit('dismounted');
  }

  private startAttack(combat: MountCombat): void {
    if (!this.isOnFooting) return;
    this.lastPhase = 0;
    const { foe } = this;
    const distance = foe && this.distanceTo(foe);
    this.animation.perform(combat.start(this.gait, distance));
    this.events.emit('attacked');
  }

  private driveAttack(
    combat: MountCombat,
    delta: number,
    cameraYaw: number,
  ): void {
    const { move } = combat;
    if (!move) return;
    const top = Math.min(move.speed, this.topSpeed(true, false));
    const pastYaw = this.steeringYaw(cameraYaw) ?? this.yaw;
    this.driveAt(this.foe, combat, move, top, delta, pastYaw);
  }

  private lookForFoe(combat: MountCombat, cameraYaw: number): void {
    const { x, y, z } = this.group.position;
    this.foe = this.findFoe(
      { x, y, z, heading: this.steeringYaw(cameraYaw), last: this.foe },
      combat.aimFor(this.gait),
    );
    const { foe } = this;
    this.isLocked =
      foe !== null &&
      combat.canLand(
        this.gait,
        this.distanceTo(foe),
        shortestAngle(this.yaw, this.yawTo(foe)),
        this.isLocked,
      );
  }

  private distanceTo({ x, z }: FoeSpot): number {
    const { position } = this.group;
    return Math.hypot(x - position.x, z - position.z);
  }

  private yawTo({ x, z }: FoeSpot): number {
    const { position } = this.group;
    return Math.atan2(x - position.x, z - position.z);
  }

  private strike(combat: MountCombat): void {
    const { move, blow } = combat;
    const { config } = this;
    if (!move || !config.combat) return;
    const { ahead, radius } = config.combat.blow;
    const { x, y, z } = this.group.position;
    this.events.emit('struck', {
      id: blow,
      x: x + Math.sin(this.yaw) * ahead,
      y,
      z: z + Math.cos(this.yaw) * ahead,
      radius,
      yaw: this.yaw,
      shove: move.shove,
      isToss: move.isToss,
      hits: 1,
      wolfHits: this.isRiding ? config.combat.wolfHits : 1,
      isHarmless: !this.isRiding,
      sound: 'hit_flesh',
    });
  }

  private startTrick(): void {
    const { position } = this.group;
    const jump = this.config.tricks?.jump;
    if (!jump) return;
    const { minSpeed, distance } = jump;
    const { path, yaw } = this;
    if (!this.isOnFooting) return;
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
    const { tricks } = this.config;
    if (!tricks) return;
    const { position } = this.group;
    this.turn(0, delta);
    if (this.trick === 'jump') {
      const { acceleration } = tricks.jump;
      this.speed = Math.min(
        this.config.speed.gallop,
        this.speed + acceleration * delta,
      );
      position.x += Math.sin(this.yaw) * this.speed * delta;
      position.z += Math.cos(this.yaw) * this.speed * delta;
      return;
    }
    this.speed = Math.max(0, this.speed - tricks.rear.braking * delta);
    if (this.speed > 0) this.advance(delta);
  }

  private drive(delta: number, cameraYaw: number): void {
    const { combat, input } = this;
    const isBusy = !!this.trick || !!combat?.attack;
    if (combat) this.lookForFoe(combat, cameraYaw);
    if (!isBusy && !this.player.isControlLocked && input.wasPressed('jump')) {
      if (combat) this.startAttack(combat);
      else this.startTrick();
    }
    if (this.trick) {
      this.driveTrick(delta);
      return;
    }
    if (combat?.attack) {
      this.driveAttack(combat, delta, cameraYaw);
      return;
    }
    const wantedYaw = this.steeringYaw(cameraYaw);
    if (wantedYaw === null) {
      this.levelOff(delta);
      return;
    }
    this.steepFor = 0;
    this.isLevelling = false;
    this.steer(
      wantedYaw,
      this.topSpeed(input.isHeld('sprint'), this.stamina.isExhausted),
      delta,
    );
  }

  private steeringYaw(cameraYaw: number): number | null {
    const { input } = this;
    if (this.player.isControlLocked) return null;
    const side = Number(input.isHeld('left')) - Number(input.isHeld('right'));
    const ahead =
      Number(input.isHeld('forward')) - Number(input.isHeld('backward'));
    return side === 0 && ahead === 0
      ? null
      : Math.atan2(side, ahead) + cameraYaw;
  }

  private levelOff(delta: number): void {
    const { spread, delay, speed, giveUp } = this.config.levelOff;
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
    if (Math.hypot(x, z) < Mount.ARRIVED || this.steepFor >= giveUp)
      this.isLevelling = false;
    const heading = this.isLevelling ? Math.atan2(x, z) : this.yaw;
    const isFacing =
      Math.abs(shortestAngle(this.yaw, heading)) < Mount.FACING_SPOT;
    const top = this.isLevelling && isFacing ? speed : 0;
    const ease =
      this.speed > this.config.roam.speed ? Infinity : this.config.roam.ease;
    this.steer(heading, top, delta, ease);
  }

  private steer(
    wantedYaw: number,
    top: number,
    delta: number,
    ease = Infinity,
    acceleration = this.config.acceleration,
  ): void {
    const off = shortestAngle(this.yaw, wantedYaw);
    const sharp = THREE.MathUtils.clamp((Math.abs(off) - 0.7) / 1.2, 0, 1);
    const wantedSpeed = THREE.MathUtils.lerp(
      top,
      Math.min(top, this.config.speed.turning),
      sharp,
    );

    this.pace = wantedSpeed;
    this.turn(off, delta);
    const rate = wantedSpeed > this.speed ? acceleration : this.config.braking;
    const change = Math.min(rate, ease) * delta;
    this.speed += THREE.MathUtils.clamp(
      wantedSpeed - this.speed,
      -change,
      change,
    );
    if (top === 0 && this.speed < Mount.STOP_SPEED) this.speed = 0;
    if (this.speed > 0) this.advance(delta);
  }

  private topSpeed(isSprinting: boolean, isTired: boolean): number {
    const { trot, gallop, swim, wade } = this.config.speed;
    if (this.isSwimming) return swim;
    const top = isSprinting && !isTired ? gallop : trot;
    return this.path.wading(this.group.position) > this.config.wadeDepth
      ? Math.min(top, wade)
      : top;
  }

  private turn(off: number, delta: number): void {
    const { slow, fast } = this.config.turnRate;
    const share = Math.min(1, this.speed / this.config.speed.gallop);
    const limit = THREE.MathUtils.lerp(slow, fast, share);
    const wanted = THREE.MathUtils.clamp(off * 5, -limit, limit);
    this.turnSpeed +=
      (wanted - this.turnSpeed) * (1 - Math.exp(-this.config.turnEase * delta));
    this.yaw += this.turnSpeed * delta;
  }

  private advance(delta: number): void {
    const { detours, minClear } = this.config.path;
    const { position } = this.group;
    const step = this.speed * delta;
    const stopping = (this.speed * this.speed) / (2 * this.config.braking);
    for (const detour of detours) {
      const heading = this.yaw + detour;
      const clear = this.path.clearance(
        position,
        heading,
        stopping + step + minClear,
      );
      if (clear < step + minClear) continue;
      const safe = Math.sqrt(2 * this.config.braking * clear);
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

  private keepOutOfRocks(delta: number): void {
    const { position } = this.group;
    const { clearSpot } = this;
    if (this.trick === 'jump') {
      this.isClear = false;
      return;
    }
    const isClear = this.path.pushOut(position, this.yaw);
    if (isClear || !this.isClear) {
      this.isClear = isClear;
      this.wedgedFor = 0;
      clearSpot.set(position.x, position.z);
      this.clearYaw = this.yaw;
      return;
    }
    position.x = clearSpot.x;
    position.z = clearSpot.y;
    this.yaw = this.clearYaw;
    this.speed = 0;
    this.turnSpeed = 0;
    this.wedgedFor += delta;
    if (this.wedgedFor > Mount.WEDGE_TIME) this.isClear = false;
  }

  private settle(delta: number): void {
    const { position, rotation } = this.group;
    const { feetSpan, floatDepth, heightRate, settleRate, maxPitch, lean } =
      this.config;
    const floor = WATER.level - floatDepth;
    const middle = this.path.ground(position.x, position.z, position.y);
    const isJumping = this.trick === 'jump';
    const { isSitting } = this.animation;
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
      : lowest + Math.max(0, highest - lowest - this.config.maxLift) / 2;
    position.y += (height - position.y) * (1 - Math.exp(-heightRate * delta));
    for (const foot of feet) {
      const isLoose = isJumping || (isSitting && foot.along < 0);
      const lift = isLoose ? 0 : Math.max(0, foot.ground - height);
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
    const { animation, combat } = this;
    if (this.trick && animation.isOnceDone) {
      this.lastPhase = animation.exitPhase(this.trick);
      this.trick = null;
    }
    if (combat?.attack && (this.isSwimming || animation.isOnceDone)) {
      this.lastPhase = animation.exitPhase(combat.attack);
      combat.attack = null;
    }
    if (combat?.attack) {
      if (combat.attack === 'attackStand') this.gait = 'walk';
      if (combat.isStriking(animation.phase)) this.strike(combat);
    } else if (this.trick)
      this.gait = this.trick === 'jump' ? 'gallop' : 'walk';
    else if (this.isSwimming) {
      this.gait = 'swim';
      animation.move('swim', this.speed);
    } else if (this.isDowned) {
      this.gait = 'walk';
      if (animation.current !== 'knockDown') {
        animation.knockDown();
        this.events.emit('knockedDown');
      }
    } else if (this.speed > 0 || Math.abs(this.turnSpeed) > 0.4) {
      this.gait = this.wantedGait();
      animation.move(this.gait, Math.max(this.speed, 1));
    } else {
      this.gait = 'walk';
      animation.rest(delta, !this.isRiding, this.follow?.isWaiting ?? false);
    }
    this.legs.release();
    animation.update(delta);
    this.bend.update(delta, this.yaw, this.lookAngle());
    this.legs.lift(this.feet);
    this.stepFeet();
    this.printFeet(delta);
  }

  private get isOnFooting(): boolean {
    return (
      !this.isSwimming &&
      this.path.wading(this.group.position) <= this.config.wadeDepth
    );
  }

  private lookAngle(): number {
    const isFree = !this.isRiding && this.animation.current === 'idle';
    return isFree ? this.roam.lookAngle(this.group.position, this.yaw) : 0;
  }

  private wantedGait(): MountGait {
    const { walkBelow, trotBelow, gaitMargin, startsInTrot } = this.config;
    const isPastTrot = this.gait === 'gallop' ? -gaitMargin : gaitMargin;
    if (this.speed > trotBelow + isPastTrot) return 'gallop';
    const isPastWalk = this.gait === 'walk' ? gaitMargin : -gaitMargin;
    const isSettingOff = startsInTrot && this.isRiding;
    const speed = isSettingOff ? Math.max(this.speed, this.pace) : this.speed;
    return speed > walkBelow + isPastWalk ? 'trot' : 'walk';
  }

  private stepFeet(): void {
    const { phase, isResting } = this.animation;
    const last = this.lastPhase;
    this.lastPhase = phase;
    if (isResting || this.isDowned) return;
    const { x, y, z } = this.group.position;
    const { gaits, tricks } = this.config;
    const { beats } =
      this.combat?.move ??
      (this.trick && tricks?.[this.trick]) ??
      gaits[this.gait];
    for (const beat of beats) {
      const hasLanded =
        phase >= last
          ? beat > last && beat <= phase
          : beat > last || beat <= phase;
      if (hasLanded) {
        const strength =
          this.trick || this.combat?.attack === 'attackStand'
            ? 1
            : Math.min(1, 0.35 + this.speed / this.config.speed.gallop);
        this.events.emit('step', { x, y, z, strength });
        if (this.trick !== 'jump') continue;
        const [takeoff, landing] = beats;
        if (beat === takeoff) this.events.emit('jumped');
        else if (beat === landing) this.events.emit('landed');
      }
    }
  }

  private printFeet(delta: number): void {
    if (this.isSwimming) {
      this.prints.reset();
      return;
    }
    this.prints.update(
      delta,
      this.speed,
      (print) => {
        this.events.emit('printed', print);
      },
      this.feet,
    );
  }

  private carryPlayer(): void {
    const { seatBone, seat, seatRotation } = this;
    this.group.updateMatrixWorld(true);
    seat.copy(this.seatOffset).applyMatrix4(seatBone.matrixWorld);
    seatBone.getWorldQuaternion(seatRotation).multiply(this.seatTurn);
    this.steadySeat
      .fromArray(this.config.seat)
      .applyMatrix4(this.group.matrixWorld);
    const { current, phase, restSeconds } = this.animation;
    const clip = Mount.RIDER_CLIPS[current];
    const { strides = 1, exitPhase = 0 } = this.combat?.move ?? {};
    this.player.ride(
      seat,
      seatRotation,
      this.yaw,
      clip,
      clip === 'rideIdle'
        ? (restSeconds / this.config.riderRestCycle) % 1
        : (phase * strides + exitPhase) % 1,
      this.config.rider,
    );
  }

  private setSeat(): void {
    this.group.updateMatrixWorld(true);
    const toBone = this.seatBone.matrixWorld.clone().invert();
    this.seatOffset.fromArray(this.config.seat).applyMatrix4(toBone);
    this.seatBone.getWorldQuaternion(this.seatTurn).invert();
  }

  private setModel(scene: THREE.Scene): void {
    this.group.rotation.order = 'YXZ';
    this.model.scale.setScalar(this.config.scale);
    this.model.position.z = this.config.ahead;
    this.group.add(this.model);
    scene.add(this.group);
    this.model.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      const mesh = child as THREE.Mesh;
      mesh.material = Array.isArray(mesh.material)
        ? mesh.material.map((material) => this.toStandard(material))
        : this.toStandard(mesh.material);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
    });
  }

  private toStandard(source: THREE.Material): THREE.Material {
    if (!isLit(source)) return source;
    let material = this.materials.get(source);
    if (!material) {
      material = convert(source, 'standard');
      this.materials.set(source, material);
    }
    return material;
  }

  private showOut(): void {
    const isShown = this.isOut && !this.isPlacementDue;
    this.group.visible = isShown;
    this.setSolid(isShown);
  }

  private setSolid(isSolid: boolean): void {
    const { world } = this.physics;
    if (!world || isSolid === (this.solid !== null)) return;
    if (this.solid) {
      world.removeCollider(this.solid, true);
      this.solid = null;
      return;
    }
    const { width, height, length } = this.config.body;
    this.solid = world.createCollider(
      RAPIER.ColliderDesc.cuboid(width / 2, height / 2, length / 2),
      this.body.body,
    );
  }

  private placeNear(): void {
    const { group, leader, path, spot } = this;
    const { hintPast, reach } = this.config.call;
    this.isPlacementDue = false;
    const isInWall = path.isWall(group.position.x, group.position.z);
    const distance = isInWall
      ? Infinity
      : group.position.distanceTo(leader.position);
    const rise = Math.abs(group.position.y - leader.position.y);
    if (distance > hintPast || rise > Mount.LEVEL) {
      const hasSpot = this.findStart(spot, Mount.LEVEL) || this.findStart(spot);
      if (hasSpot && spot.distanceTo(leader.position) < distance) {
        this.yaw = leader.facing;
        group.rotation.y = this.yaw;
        group.position.copy(spot);
      } else if (distance > reach) this.setStart();
      this.setCentre();
      this.body.body.setTranslation(this.centre, true);
    }
    this.showOut();
  }

  private setPlacement(
    save: MountSave | null,
    isOpen: MountSetup['isOpen'],
  ): void {
    if (!save || !isOpen(save.x, save.z) || houseAt(save.x, save.z)) {
      this.setStart();
      return;
    }
    this.yaw = save.yaw;
    this.group.position.set(save.x, save.y, save.z);
    this.group.rotation.y = save.yaw;
    this.isMountPending = this.isOut && save.isRiding;
  }

  private setStart(): void {
    const { position } = this.leader;
    const { startDistance } = this.config;
    const { wide } = Mount.START_RINGS;
    this.yaw = this.leader.facing;
    this.group.rotation.y = this.yaw;
    if (
      this.findStart(this.group.position) ||
      this.findStart(this.group.position, Infinity, wide)
    )
      return;
    const x = position.x + Math.sin(this.yaw + Mount.SIDE) * startDistance;
    const z = position.z + Math.cos(this.yaw + Mount.SIDE) * startDistance;
    if (this.path.depth(x, z) > this.config.floatDepth)
      this.group.position.set(x, WATER.level - this.config.floatDepth, z);
    else this.group.position.copy(position);
  }

  private findStart(
    out: THREE.Vector3,
    maxRise = Infinity,
    rings = Mount.START_RINGS.near,
  ): boolean {
    const { facing, position } = this.leader;
    const { startDistance } = this.config;
    for (let ring = 1; ring <= rings; ring++) {
      for (let i = 0; i < Mount.START_DIRECTIONS; i++) {
        const angle =
          facing + Mount.SIDE + (i / Mount.START_DIRECTIONS) * Math.PI * 2;
        const x = position.x + Math.sin(angle) * startDistance * ring;
        const z = position.z + Math.cos(angle) * startDistance * ring;
        if (this.path.isWall(x, z)) continue;
        const y = this.path.ground(x, z, position.y);
        if (y < WATER.level + 0.1 || Math.abs(y - position.y) > maxRise)
          continue;
        out.set(x, y, z);
        const isOpen = [0, 1, 2, 3].every(
          (quarter) =>
            this.path.fits(out, facing + quarter * Mount.SIDE) &&
            this.path.clearance(out, facing + quarter * Mount.SIDE, 1) >= 1,
        );
        if (isOpen) return true;
      }
    }
    return false;
  }

  private syncBody(): void {
    this.setCentre();
    this.body.body.setNextKinematicTranslation(this.centre);
    this.body.body.setNextKinematicRotation(this.group.quaternion);
  }

  private setCentre(): void {
    this.centre
      .set(0, this.config.body.centre, 0)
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
      throw new Error(`${this.config.name} needs a loaded physics world`);
    }
    return body;
  }

  private findSeatBone(): THREE.Object3D {
    const bone = this.model.getObjectByName(this.config.seatBone);
    if (!bone) throw new Error(`${this.config.name} has no seat bone`);
    return bone;
  }
}
