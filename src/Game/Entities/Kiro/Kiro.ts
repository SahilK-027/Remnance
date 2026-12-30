import * as THREE from 'three';
import { KIRO } from '../../../Config/kiro';
import { NAVIGATION } from '../../../Config/navigation';
import { PET_DEFENCE } from '../../../Config/petDefence';
import { WATER } from '../../../Config/water';
import type { ArrowKind } from '../../../Types/archery';
import type {
  KiroEvents,
  KiroPreySource,
  KiroSave,
  KiroSetup,
} from '../../../Types/kiro';
import type { FoeHolder } from '../../../Types/petDefence';
import type { PetLead, PetSurface } from '../../../Types/pets';
import type { WarmUpStage, WarmUpTarget } from '../../../Types/warmUp';
import type {
  Wolf,
  WolfCoat,
  WolfCompanion,
  WolfSenses,
  WolfTarget,
} from '../../../Types/wolves';
import EventEmitter from '../../Core/EventEmitter';
import { enterState } from '../../Sim/Behaviour/stateMachine';
import type NavGrid from '../../Sim/Navigation/NavGrid';
import WarpEffect from '../../Systems/Warp/WarpEffect';
import { houseAt } from '../../World/Villages/houseAt';
import DangerSense from '../Animals/DangerSense';
import HuntMark from '../Animals/HuntMark';
import type WildWolves from '../Wolves/WildWolves';
import type WolfRig from '../Wolves/WolfRig';
import KiroCross from './KiroCross';
import KiroDefence from './KiroDefence';
import KiroFollow from './KiroFollow';
import KiroHunter from './KiroHunter';
import KiroIdle from './KiroIdle';
import KiroMotion from './KiroMotion';

export default class Kiro implements WolfCompanion, WarmUpTarget {
  private static readonly ON_GROUND = 2.5;
  private static readonly OTHER_REGION = 4;
  private static readonly STUCK = 0.8;
  private static readonly DRY_STEP = 0.5;
  private static readonly WADE = 0.3;
  private static readonly TRYING_FROM = 8; // from her his getting nowhere counts as lost
  private static readonly STALL_FROM = 16; // from her not closing in counts as lost
  private static readonly STALL = 5; // time without closing in before he warps
  private static readonly PROGRESS = 1;
  private static readonly WORN_LIE_SPEED = 1.6;
  private static readonly WARP_BACK = 3; // behind her the landing spot is sought first
  private static readonly WARP_SLOT = 6; // round the slot, then round her, a landing spot is sought
  private static readonly WARP_WIDE = 20; // round her, the last try
  private static readonly LEVEL_RINGS = [3, 5, 7]; // round her a landing spot level with her is sought
  private static readonly LEVEL_TURNS = [Math.PI, 2.2, -2.2, 1.2, -1.2, 0]; // off her heading, behind her first
  private static readonly LEVEL_SNAP = 2;
  private static readonly ESCAPE_SNAP = 4; // round the point he runs to when scared
  private static readonly SEEN_LIFT = 0.5;
  private static readonly SEEN_EDGE = 1.1; // NDC past the screen edge still counted as seen

  private readonly ground: PetSurface;
  private readonly grid: NavGrid;
  private readonly wolves: WildWolves;
  private readonly target: WolfTarget;
  private readonly leader: PetLead;
  private readonly waited: WolfSenses; // Inyo in a house, as if she stood still outside its door
  private readonly camera: THREE.PerspectiveCamera;
  private readonly root: THREE.Group;
  private readonly rig: WolfRig;
  private readonly motion: KiroMotion;
  private readonly warp: WarpEffect;
  private readonly mark: HuntMark;
  private readonly defence: KiroDefence;
  private readonly hunter: KiroHunter;
  private readonly idle: KiroIdle;
  private readonly following: KiroFollow;
  private readonly crossing: KiroCross;
  private readonly fear: DangerSense;
  private readonly isBowOut: () => boolean;
  private readonly isAiming: () => boolean;
  private readonly point: { x: number; z: number };
  private readonly seen: THREE.Vector3;
  private readonly cameraPosition: THREE.Vector3;
  private clock: number;
  private hp: number;
  private wornTime: number;
  private immuneUntil: number;
  private hurtAt: number;
  private regenTime: number;
  private lostTime: number;
  private closest: number;
  private stallTime: number;
  private isCutOff: boolean; // water or a drop parts his ground from hers
  private crossTime: number;
  private apartTime: number;
  private sizeFrom: number;
  private sizeShare: number;
  private sizeDuration: number;
  private wasInBoat: boolean;
  private isAppearDue: boolean;
  private hasWaitedOnShore: boolean;
  private isAway: boolean; // tamed, but another companion is out
  private bites: number;
  private isLent: boolean; // out for testing without being tamed, never saved

  public readonly body: Wolf;
  public readonly events: EventEmitter<KiroEvents>;
  public isTamed: boolean;
  public coat: WolfCoat;

  public constructor(setup: KiroSetup) {
    this.ground = setup.ground;
    this.grid = setup.navGrid;
    this.wolves = setup.wolves;
    this.target = setup.target;
    this.leader = setup.leader;
    this.waited = { ...setup.wolves.inyo };
    this.camera = setup.camera;
    this.isBowOut = setup.isBowOut;
    this.isAiming = setup.isAiming;
    this.events = new EventEmitter();
    this.root = new THREE.Group();
    this.setRoot(setup.scene);
    this.isTamed = !!setup.save?.isTamed;
    this.coat = setup.save?.coat ?? 'brown';
    this.rig = this.wolves.createKiroRig(this.coat);
    this.setBand(setup.band.scene, setup.bandTexture);
    this.body = this.createBody(setup.save);
    this.motion = new KiroMotion(
      this.body,
      this.rig,
      setup.brain,
      this.grid,
      this.ground,
    );
    this.warp = new WarpEffect(this.root, this.camera, setup.pixelHeight);
    this.mark = new HuntMark(
      this.root,
      setup.markSeenTexture,
      setup.markChaseTexture,
      this.camera,
    );
    this.defence = new KiroDefence(
      this.motion,
      this.wolves,
      setup.pulled,
      this.createHolder(),
    );
    this.hunter = new KiroHunter(
      this.motion,
      this.mark,
      this.events,
      this.camera,
      setup.prey,
    );
    this.idle = new KiroIdle(
      this.motion,
      this.target,
      Kiro.findRabbits(setup.prey),
    );
    this.following = new KiroFollow(this.motion, this.idle);
    this.crossing = new KiroCross(this.motion, this.ground);
    this.fear = new DangerSense(setup.fire, () => {
      const { x, y, z } = this.body;
      this.events.emit('spooked', { x, y, z });
    });
    this.point = { x: 0, z: 0 };
    this.seen = new THREE.Vector3();
    this.cameraPosition = new THREE.Vector3();
    this.clock = 0;
    this.hp = KIRO.hp;
    this.wornTime = 0;
    this.immuneUntil = 0;
    this.hurtAt = -Infinity;
    this.regenTime = 0;
    this.lostTime = 0;
    this.closest = Infinity;
    this.stallTime = 0;
    this.isCutOff = false;
    this.crossTime = 0;
    this.apartTime = 0;
    this.sizeFrom = 1;
    this.sizeShare = 1;
    this.sizeDuration = 0;
    this.wasInBoat = false;
    this.isAppearDue = this.isTamed && this.isFar();
    this.hasWaitedOnShore = !!setup.save?.hasWaitedOnShore;
    this.isAway = false;
    this.bites = 0;
    this.isLent = false;
    this.setStart(setup.save);
  }

  public get restLeft(): number {
    return this.isOut ? this.wornTime : 0;
  }

  public get isOut(): boolean {
    return this.isTamed && !this.isAway;
  }

  public get isTargetable(): boolean {
    return this.isOut && !this.warp.isActive && this.wornTime <= 0;
  }

  public get canHunt(): boolean {
    return this.isOut && this.hunter.hasOffer;
  }

  public get health(): number {
    return this.hp;
  }

  public get saveState(): KiroSave {
    const isTamed = this.isTamed && !this.isLent;
    return {
      isTamed,
      coat: isTamed ? this.coat : null,
      x: this.body.x,
      z: this.body.z,
      yaw: this.body.agent.yaw,
      hasWaitedOnShore: this.hasWaitedOnShore,
    };
  }

  public get bodies(): readonly THREE.Object3D[] {
    return [this.rig.holder];
  }

  public canFeed(feet: THREE.Vector3): boolean {
    return (
      this.isTamed &&
      this.isOut &&
      this.wornTime > 0 &&
      this.motion.distanceTo(feet.x, feet.z) <= KIRO.tameRadius
    );
  }

  public tryInteract(feet: THREE.Vector3): boolean {
    if (this.isTamed) return this.feed(feet);
    if (!this.nearDowned(feet)) return false;
    this.tame();
    return true;
  }

  public sendHunt(): boolean {
    return this.isOut && this.hunter.send();
  }

  public hideMark(): void {
    this.mark.hide();
  }

  public teleport(): boolean {
    return this.isOut && this.withBeach(() => this.startWarp());
  }

  public warpNextFrame(): void {
    this.isAppearDue = this.isOut;
  }

  public lend(): void {
    if (this.isTamed) return;
    this.isTamed = true;
    this.isLent = true;
    this.isAppearDue = true;
    this.join();
  }

  public setOut(isOut: boolean): void {
    if (isOut === !this.isAway) return;
    this.isAway = !isOut;
    this.rig.holder.visible = isOut;
    if (isOut) {
      this.isAppearDue = this.isTamed;
      return;
    }
    this.defence.drop();
    this.hunter.end();
    this.warp.end(this.rig);
    this.mark.hide();
  }

  public startle(point: THREE.Vector3, kind: ArrowKind): void {
    if (this.isTamed) this.fear.startle(point, this.body, kind);
  }

  public knockOut(): void {
    if (!this.isTamed || this.wornTime > 0) return;
    this.hp = 0;
    this.events.emit('health', this.hp);
    this.wearOut();
  }

  public revive(): void {
    if (this.wornTime <= 0) return;
    this.wornTime = 0;
    this.recover();
    this.events.emit('fed');
  }

  public takeBite(damage: number): boolean {
    if (!this.isTargetable) return false;
    this.bites++;
    return this.bites % PET_DEFENCE.hurtsEvery !== 0 || this.takeHit(damage);
  }

  public takeHit(damage: number): boolean {
    if (!this.isTargetable || this.clock < this.immuneUntil) return false;
    this.immuneUntil = this.clock + KIRO.hitImmune;
    this.hp = Math.max(0, this.hp - damage);
    this.hurtAt = this.clock;
    this.regenTime = 0;
    this.events.emit('health', this.hp);
    if (this.hp <= 0) {
      this.wearOut();
      return true;
    }
    const duration =
      this.rig.play('Flinch', { loop: false, fade: 0.08, restart: true }) ||
      0.5;
    if (!this.defence.hurt(duration)) this.motion.clipTime = duration;
    this.body.speed *= 0.3;
    return true;
  }

  public info(): Record<string, unknown> {
    const motion = this.motion;
    const inyo = this.inyo;
    const fight = this.defence.fight;
    return {
      tamed: this.isTamed,
      coat: this.coat,
      clip: this.rig.currentName,
      hp: this.hp,
      worn: Number(this.wornTime.toFixed(1)),
      watching: this.defence.threat?.index ?? null,
      fight: fight?.step ?? null,
      hunt: this.hunter.label,
      errand: this.idle.errand?.kind ?? null,
      state: motion.isResting
        ? 'rest'
        : this.warp.phase
          ? `warp:${this.warp.phase}`
          : motion.isMoving
            ? 'follow'
            : 'idle',
      speed: Number(this.body.speed.toFixed(2)),
      distance: Number(motion.distanceTo(inyo.x, inyo.z).toFixed(1)),
      route: this.body.routeOk,
    };
  }

  public setWarmUp(stage: WarmUpStage): void {
    const on = stage !== 'off';
    const holder = this.rig.holder;
    if (!this.isTamed) {
      if (on && !holder.parent) this.root.add(holder);
      else if (!on) holder.removeFromParent();
    }
    if (!this.warp.isActive)
      this.rig.uniforms.uCutOn.value = stage === 'dissolve' ? 1 : 0;
    this.warp.setWarmUp(on);
    if (on)
      this.mark.show(
        holder.position.x,
        holder.position.y,
        holder.position.z,
        KIRO.hunt.mark.markLift.rabbit,
        true,
      );
    else this.mark.hide();
  }

  public update(delta: number): void {
    if (!this.isOut) {
      this.mark.hide();
      return;
    }
    this.withBeach(() => {
      this.step(delta);
    });
  }

  public destroy(): void {
    this.hunter.end();
    this.warp.destroy();
    this.mark.destroy();
    this.rig.destroy();
    this.wolves.setCompanion(null);
    this.root.removeFromParent();
    this.events.destroy();
  }

  private get inyo(): Readonly<WolfSenses> {
    const { inyo } = this.wolves;
    const { facing, isIndoors, position } = this.leader;
    if (!isIndoors) return inyo;
    const { x, y, z } = position;
    return Object.assign(this.waited, inyo, {
      x,
      y,
      z,
      region: this.grid.regionAt(x, z),
      isReachable: false,
      speed: 0,
      velocityX: 0,
      velocityZ: 0,
      facing,
      facingSlow: facing,
      facingX: Math.sin(facing),
      facingZ: Math.cos(facing),
    });
  }

  private withBeach<Result>(run: () => Result): Result {
    const grid = this.grid;
    const mask = grid.regionMask;
    grid.regionMask = NAVIGATION.companionAllowed;
    try {
      return run();
    } finally {
      grid.regionMask = mask;
    }
  }

  private setRoot(scene: THREE.Scene): void {
    this.root.name = 'Kiro';
    scene.add(this.root);
  }

  private createHolder(): FoeHolder {
    const isAble = (): boolean => this.isTargetable;
    const body = (): Wolf => this.body;
    return {
      get isAble(): boolean {
        return isAble();
      },
      get yaw(): number {
        return body().agent.yaw;
      },
      get speed(): number {
        return body().speed;
      },
      shield: null,
      place: (into) => {
        const { x, y, z } = this.body;
        into.set(x, y, z);
      },
      takeBite: () => this.takeBite(1),
    };
  }

  private setBand(band: THREE.Object3D, texture: THREE.Texture): void {
    this.rig.attachBand(band, texture, KIRO.band.roughness);
  }

  private createBody(save: KiroSave | null): Wolf {
    const { x, z } = this.startSpot(save);
    return this.wolves.createKiroBody(this.rig, x, z, save?.yaw ?? 0);
  }

  private setStart(save: KiroSave | null): void {
    const { x, z } = this.startSpot(save);
    this.withBeach(() => this.grid.islandSize(x, z));
    if (this.isTamed) this.join();
    this.motion.applyTransform(1);
  }

  private isFar(): boolean {
    const { x, z } = this.target.position;
    return this.motion.distanceTo(x, z) > KIRO.teleportFar;
  }

  private startSpot(save: KiroSave | null): { x: number; z: number } {
    const feet = this.leader.position;
    const isSaved =
      this.isTamed &&
      save !== null &&
      !this.ground.isWall(save.x, save.z) &&
      !houseAt(save.x, save.z);
    return isSaved ? { x: save.x, z: save.z } : { x: feet.x, z: feet.z };
  }

  private join(): void {
    const wolves = this.wolves;
    wolves.isKiroTamed = true;
    wolves.kiroCoat = this.coat;
    wolves.recoat();
    wolves.endWaiting();
    wolves.setCompanion(this);
    this.root.add(this.rig.holder);
  }

  private nearDowned(feet: THREE.Vector3): Wolf | null {
    const wolf = this.wolves.tameable;
    if (!wolf) return null;
    const far =
      (wolf.x - feet.x) ** 2 + (wolf.z - feet.z) ** 2 > KIRO.tameRadius ** 2 ||
      Math.abs(wolf.y - feet.y) > KIRO.tameHeight;
    return far ? null : wolf;
  }

  private tame(): void {
    const pose = this.wolves.adoptTamed();
    if (!pose) return;
    const body = this.body;
    const rig = this.rig;
    this.coat = pose.coat;
    rig.setCoat(this.wolves.coatTexture(pose.coat));
    rig.setSize(pose.sizeScale);
    this.motion.placeAt(pose.x, pose.y, pose.z, pose.yaw);
    body.pitch = pose.pitch;
    body.roll = pose.roll;
    body.lift = pose.lift;
    rig.uniforms.uCutOn.value = 0;
    rig.play('LieLoop', { fade: 0 });
    this.isTamed = true;
    this.isAppearDue = false;
    this.hp = KIRO.hp;
    this.join();
    const duration = rig.play('GetUp', { loop: false, fade: 0.25 }) || 1;
    this.motion.standTime = duration;
    this.motion.idleTime = 0;
    this.sizeFrom = rig.sizeScale;
    this.sizeShare = 0;
    this.sizeDuration = duration;
    this.events.emit('tamed');
  }

  private feed(feet: THREE.Vector3): boolean {
    if (!this.isOut || this.wornTime <= 0) return false;
    if (this.motion.distanceTo(feet.x, feet.z) > KIRO.tameRadius) return false;
    this.wornTime = 0;
    this.recover();
    this.events.emit('fed');
    return true;
  }

  private recover(): void {
    this.hp = KIRO.hp;
    this.regenTime = 0;
    this.events.emit('health', this.hp);
    this.motion.isResting = true;
    this.motion.getUp();
  }

  private wearOut(): void {
    this.defence.drop();
    this.idle.errand = null;
    this.wornTime = KIRO.wornTime;
    this.motion.lieDown(Kiro.WORN_LIE_SPEED);
    this.events.emit('worn');
  }

  private tickWorn(delta: number): void {
    const motion = this.motion;
    this.wornTime -= delta;
    this.body.desiredSpeed = 0;
    this.body.speed = 0;
    if (motion.clipTime > 0 && (motion.clipTime -= delta) <= 0)
      this.rig.play('LieLoop', { fade: 0.35 });
    if (this.wornTime > 0) return;
    this.wornTime = 0;
    this.recover();
  }

  private regenerate(delta: number): void {
    if (
      this.defence.fight ||
      this.wornTime > 0 ||
      this.hp >= KIRO.hp ||
      this.clock - this.hurtAt <= KIRO.regenDelay
    )
      return;
    this.regenTime += delta;
    if (this.regenTime < KIRO.regenEvery) return;
    this.regenTime = 0;
    this.hp++;
    this.events.emit('health', this.hp);
  }

  private growSize(delta: number): void {
    if (this.sizeShare >= 1) return;
    this.sizeShare = Math.min(
      1,
      this.sizeShare + delta / Math.max(0.01, this.sizeDuration),
    );
    const eased = THREE.MathUtils.smoothstep(this.sizeShare, 0, 1);
    this.rig.setSize(this.sizeFrom + (1 - this.sizeFrom) * eased);
  }

  private step(delta: number): void {
    const motion = this.motion;
    const defence = this.defence;
    const hunter = this.hunter;
    const inyo = this.inyo;
    const target = this.target;
    this.clock += delta;
    motion.look = 0;
    this.growSize(delta);

    const isBusy = this.warp.isActive || this.wornTime > 0;
    this.fear.update(delta);
    defence.sense(delta);
    const threat = defence.threat;
    this.idle.beginFrame(threat, delta);
    if (
      hunter.hunt &&
      (threat ||
        isBusy ||
        target.isInBoat ||
        target.isGliding ||
        target.isSwimming ||
        inyo.isDowned ||
        !inyo.isPresent)
    )
      hunter.end();
    const isFree =
      !isBusy &&
      this.isOnGround(inyo) &&
      !defence.fight &&
      !threat &&
      motion.standTime <= 0;
    const { range, nearRange } = KIRO.hunt;
    hunter.scan(
      inyo,
      delta,
      isFree,
      this.isAiming(),
      this.isBowOut() ? range : nearRange,
    );
    this.regenerate(delta);

    if (this.warp.isActive) {
      if (this.warp.update(delta, this.rig, this.body)) this.arrive();
    } else if (this.wornTime > 0) {
      this.tickWorn(delta);
    } else if (motion.standTime > 0) {
      motion.tickStand(delta);
    } else if (this.crossing.isActive) {
      this.crossing.update(delta);
      this.crossTime = 0;
      this.lostTime = 0;
    } else if (!this.tryWarp(inyo, delta)) {
      this.act(inyo, delta);
    }
    this.idle.endFrame();

    motion.applyTransform(delta);
    this.warp.updateSparks(delta, this.rig, this.body, this.body.agent.yaw);
    this.rig.update(delta, motion.look);
    this.mark.update(delta);
    hunter.showMark();
  }

  private tryWarp(inyo: Readonly<WolfSenses>, delta: number): boolean {
    if (this.defence.fight || this.hunter.hunt) return false;
    const body = this.body;
    const distance = this.motion.distanceTo(inyo.x, inyo.z);
    const isOnGround = this.isOnGround(inyo);
    const wanted =
      this.isAppearDue ||
      !this.motion.isOpen(body.x, body.z) ||
      (isOnGround && this.needsWarp(inyo, distance, delta));
    if (!isOnGround) {
      this.lostTime = 0;
      this.isCutOff = false;
      this.crossTime = 0;
      this.apartTime = 0;
    }
    if (!wanted) return false;
    if (!this.startWarp()) {
      this.apartTime = 0;
      this.lostTime = 0;
      return false;
    }
    this.isAppearDue = false;
    return true;
  }

  private act(inyo: Readonly<WolfSenses>, delta: number): void {
    const target = this.target;
    const threat = this.defence.threat;
    if (target.isInBoat && !this.wasInBoat && !this.hasWaitedOnShore) {
      this.hasWaitedOnShore = true;
      this.events.emit('waitsOnShore');
    }
    this.wasInBoat = target.isInBoat;
    this.motion.gait = null;
    if (this.fear.isStartled) this.defence.drop();
    else if (!target.isInBoat && this.defence.update(inyo, delta)) {
      this.hunter.end();
      this.motion.fightBody(delta, this.defence.fight?.foe ?? null);
      return;
    }
    if (this.avoidDanger(inyo, delta)) {
      this.hunter.end();
      this.motion.moveBody(delta, threat, threat);
      return;
    }
    const isOnGround = this.isOnGround(inyo);
    if (this.hunter.hunt && isOnGround) this.hunter.update(inyo, delta);
    else
      this.following.follow(inyo, isOnGround && !this.isCutOff, threat, delta);
    this.motion.moveBody(delta, threat, threat);
  }

  private avoidDanger(inyo: Readonly<WolfSenses>, delta: number): boolean {
    const { body, fear, idle, motion } = this;
    fear.sense(body);
    if (fear.isFleeing) {
      if (motion.getUp()) return true;
      motion.idleTime = 0;
      motion.isMoving = true;
      const away = fear.refuge(body);
      const isOpen = motion.nearestOpen(away.x, away.z, Kiro.ESCAPE_SNAP);
      const { x, z } = isOpen ? motion.spot : away;
      motion.chase(x, z, KIRO.maxSpeed, delta, fear.distanceLeft);
      motion.gaitCurrent = 'Run';
      motion.gait = 'Run';
      return true;
    }
    if (!fear.blocks(Math.atan2(inyo.x - body.x, inyo.z - body.z)))
      return false;
    motion.isMoving = false;
    motion.gaitCurrent = null;
    body.routeOk = true;
    body.stuckTime = 0;
    idle.errand = null;
    idle.update(inyo, this.defence.threat, delta);
    return true;
  }

  private needsWarp(
    inyo: Readonly<WolfSenses>,
    distance: number,
    delta: number,
  ): boolean {
    const body = this.body;
    const motion = this.motion;
    if (distance > KIRO.teleportMax) return true;
    if (inyo.region !== body.region && distance > Kiro.OTHER_REGION) {
      this.crossTime += delta;
      if (this.crossTime > KIRO.farPatience || distance > KIRO.teleportFar * 2)
        return true;
      this.isCutOff = !this.crossing.start(inyo);
      if (!this.isCutOff) return false;
      this.lostTime += delta;
      return this.lostTime > KIRO.cutOffTime;
    }
    this.crossTime = 0;
    this.isCutOff = motion.isCutOff(inyo);
    const isApart = motion.isApart(inyo);
    this.apartTime = isApart ? this.apartTime + delta : 0;
    const isLost =
      this.isCutOff ||
      ((isApart || distance > Kiro.TRYING_FROM) &&
        (body.stuckTime > Kiro.STUCK || !body.routeOk)) ||
      this.isStalled(distance, delta);
    this.lostTime = isLost
      ? this.lostTime + delta
      : Math.max(0, this.lostTime - delta);
    return (
      this.apartTime > KIRO.apart.time ||
      this.lostTime > (this.isCutOff ? KIRO.cutOffTime : KIRO.lostTime)
    );
  }

  private isStalled(distance: number, delta: number): boolean {
    if (distance < Kiro.STALL_FROM || distance < this.closest - Kiro.PROGRESS) {
      this.closest = distance;
      this.stallTime = 0;
      return false;
    }
    this.stallTime += delta;
    return this.stallTime > Kiro.STALL;
  }

  private landing(
    x: number,
    z: number,
    radius: number,
    island: number,
  ): boolean {
    const inyo = this.inyo;
    const { grid, point } = this;
    if (
      !grid.nearestWalkable(
        x,
        z,
        inyo.region,
        point,
        radius,
        KIRO.minIsland,
        island,
      )
    )
      return false;
    return this.isDryLine(inyo.x, inyo.z, point.x, point.z);
  }

  private levelLanding(): boolean {
    const inyo = this.inyo;
    const island = this.grid.islandAt(inyo.x, inyo.z);
    for (const distance of Kiro.LEVEL_RINGS)
      for (const turn of Kiro.LEVEL_TURNS) {
        const yaw = inyo.facingSlow + turn;
        const x = inyo.x + Math.sin(yaw) * distance;
        const z = inyo.z + Math.cos(yaw) * distance;
        if (
          this.landing(x, z, Kiro.LEVEL_SNAP, island) &&
          this.motion.isLevel(inyo, this.point.x, this.point.z)
        )
          return true;
      }
    return false;
  }

  private anyLanding(): boolean {
    const inyo = this.inyo;
    const island = this.motion.herIsland(inyo);
    const backX = inyo.x - Math.sin(inyo.facingSlow) * Kiro.WARP_BACK;
    const backZ = inyo.z - Math.cos(inyo.facingSlow) * Kiro.WARP_BACK;
    const found =
      this.landing(backX, backZ, Kiro.WARP_SLOT, island) ||
      this.landing(inyo.x, inyo.z, Kiro.WARP_SLOT, island) ||
      this.landing(inyo.x, inyo.z, Kiro.WARP_WIDE, island);
    return found && (!this.motion.isApart(inyo) || this.isCloserInHeight());
  }

  private isCloserInHeight(): boolean {
    const { y } = this.inyo;
    const landing = this.ground.getHeight(this.point.x, this.point.z);
    return Math.abs(landing - y) < Math.abs(this.body.y - y) - Kiro.PROGRESS;
  }

  private isDryLine(
    fromX: number,
    fromZ: number,
    toX: number,
    toZ: number,
  ): boolean {
    const field = this.ground;
    const length = Math.hypot(toX - fromX, toZ - fromZ);
    const steps = Math.ceil(length / Kiro.DRY_STEP);
    for (let step = 1; step <= steps; step++) {
      const share = step / steps;
      const height = field.getHeight(
        fromX + (toX - fromX) * share,
        fromZ + (toZ - fromZ) * share,
      );
      if (height < WATER.level - Kiro.WADE) return false;
    }
    return true;
  }

  private startWarp(): boolean {
    const inyo = this.inyo;
    const motion = this.motion;
    const point = this.point;
    if (!this.levelLanding() && !this.anyLanding()) return false;
    const { x, z } = point;
    this.warp.toYaw = Math.atan2(inyo.x - x, inyo.z - z);
    this.lostTime = 0;
    this.closest = Infinity;
    this.stallTime = 0;
    this.apartTime = 0;
    this.isCutOff = false;
    motion.isMoving = false;
    motion.isResting = false;
    motion.standTime = 0;
    this.body.speed = 0;
    this.body.desiredSpeed = 0;
    enterState(this.body.clock, KiroMotion.FOLLOW);
    const isInstant = this.warp.begin(
      this.rig,
      this.body,
      x,
      z,
      this.ground.getHeight(x, z),
      this.isSeen(),
    );
    if (isInstant) this.arrive();
    else this.rig.play('Warp', { loop: false, fade: 0.2 });
    return true;
  }

  private arrive(): void {
    const to = this.warp.target;
    this.motion.placeAt(to.x, to.y, to.z, this.warp.toYaw);
    this.body.lift = 0;
    this.body.roll = 0;
    if (!this.rig.play('Appear', { loop: false, fade: 0.05 }))
      this.rig.play('Idle', { fade: 0.05 });
    this.warp.arrive(this.rig, this.body);
    this.motion.clipTime = 0;
    this.motion.idleTime = 0;
  }

  private isOnGround(inyo: Readonly<WolfSenses>): boolean {
    const target = this.target;
    return (
      !inyo.isDowned &&
      !target.isInBoat &&
      !target.isGliding &&
      !target.isSwimming &&
      inyo.y - this.ground.getHeight(inyo.x, inyo.z) < Kiro.ON_GROUND
    );
  }

  private isSeen(): boolean {
    const body = this.body;
    this.camera.getWorldPosition(this.cameraPosition);
    this.seen.set(body.x, body.y, body.z);
    if (this.cameraPosition.distanceTo(this.seen) > KIRO.appearRadius)
      return false;
    this.seen.y += Kiro.SEEN_LIFT;
    this.seen.project(this.camera);
    const edge = Kiro.SEEN_EDGE;
    return (
      Math.abs(this.seen.x) < edge &&
      Math.abs(this.seen.y) < edge &&
      this.seen.z < 1
    );
  }

  private static findRabbits(prey: KiroSetup['prey']): KiroPreySource | null {
    return prey.find(([kind]) => kind === 'rabbit')?.[1] ?? null;
  }
}
