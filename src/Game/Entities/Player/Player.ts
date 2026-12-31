import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import { ARCHERY } from '../../../Config/archery';
import { BOAT } from '../../../Config/boat';
import { PHYSICS } from '../../../Config/physics';
import { PLAYER } from '../../../Config/player';
import type { ArcheryParams } from '../../../Types/archery';
import type { BoatRide } from '../../../Types/boat';
import type { BuffFit } from '../../../Types/buffs';
import type { Action } from '../../../Types/input';
import type { FoodEffect } from '../../../Types/inventory';
import type { OutfitAsset } from '../../../Types/loadout';
import type { RiderPoseConfig } from '../../../Types/mount';
import type { RayHit } from '../../../Types/physics';
import type {
  FaceName,
  PlayerClip,
  PlayerDrive,
  PlayerEvents,
  PlayerGait,
  PlayerSetup,
  StaminaUse,
} from '../../../Types/player';
import type { HairWind } from '../../../Types/playerHair';
import EventEmitter from '../../Core/EventEmitter';
import type Input from '../../Core/Input';
import type InterpolatedBody from '../../Core/Physics/InterpolatedBody';
import type Physics from '../../Core/Physics/Physics';
import { lerpAngle, shortestAngle } from '../../Utils/angle';
import type HeightField from '../../World/Terrain/HeightField';
import HurtFlash from '../HurtFlash';
import PlayerAnimation from './PlayerAnimation';
import PlayerBoatStance from './PlayerBoatStance';
import PlayerBuffs from './PlayerBuffs';
import PlayerColliderView from './PlayerColliderView';
import PlayerDissolve from './PlayerDissolve';
import PlayerFace from './PlayerFace';
import PlayerFade from './PlayerFade';
import PlayerGround from './PlayerGround';
import PlayerHair from './PlayerHair';
import PlayerHealth from './PlayerHealth';
import PlayerKnockback from './PlayerKnockback';
import type PlayerMap from './PlayerMap';
import PlayerSlide from './PlayerSlide';
import PlayerStairs from './PlayerStairs';
import PlayerStamina from './PlayerStamina';
import PlayerSwim from './PlayerSwim';
import type PlayerSword from './PlayerSword';
import PlayerUntangle from './PlayerUntangle';

export default class Player {
  private static readonly SNAP_ANGLE = 0.01;
  private static readonly BOAT_THRILL = { from: 0.92, over: 0.5 } as const; // shares of the boat's top speed, she smiles once in between
  private static readonly FREE_GAIT: PlayerGait = {
    pace: 1,
    stride: 1,
    canSprint: true,
  };

  private readonly scene: THREE.Scene;
  private readonly physics: Physics;
  private readonly heightField: HeightField;
  private readonly input: Input;
  private readonly boatStance: PlayerBoatStance;
  private readonly animation: PlayerAnimation;
  private readonly ground: PlayerGround;
  private readonly slide: PlayerSlide;
  private readonly stairs: PlayerStairs;
  private readonly untangle: PlayerUntangle;
  private moveAngle: number; // the way she last walked
  private readonly swim: PlayerSwim;
  private readonly stamina: PlayerStamina;
  private readonly health: PlayerHealth;
  private readonly knockback: PlayerKnockback;
  private readonly face: PlayerFace;
  private readonly hair: PlayerHair;
  private readonly hurtFlash: HurtFlash;
  private readonly colliderView: PlayerColliderView;
  private readonly staminaUse: StaminaUse;
  private readonly body: InterpolatedBody;
  private readonly spawn: THREE.Vector3;
  private hallSpawn: { feet: THREE.Vector3; yaw: number } | null; // where a downed Inyo wakes inside a shrine hall
  private readonly centre: THREE.Vector3;
  private readonly velocity: { x: number; y: number; z: number };
  private readonly spineBones: readonly THREE.Object3D[];
  private readonly chestPosition: THREE.Vector3; // aim pivot over the feet, fixed to the body so turning cannot move it
  private readonly bendAxis: THREE.Vector3;
  private readonly bendRotation: THREE.Quaternion;
  private readonly parentRotation: THREE.Quaternion;
  private readonly localBend: THREE.Quaternion;
  private yaw: number;
  private previousYaw: number;
  private wasAirborne: boolean;
  private coyoteLeft: number;
  private bufferLeft: number;
  private wasJumpHeld: boolean;
  private inputX: number;
  private inputZ: number;
  private archeryParams: Readonly<ArcheryParams> | null; // set while the bow is out
  private gait: PlayerGait; // the sword slows, drives and steadies her through it
  private drive: PlayerDrive | null; // an attack turns her and may step her in place of her own steering
  private aimFacingLock: boolean; // aiming turns the body to the crosshair
  private inBoat: boolean; // passenger: the boat places the body and picks the clip
  private isThrilled: boolean;
  private riding: boolean; // passenger: the horse places the body and picks the clip
  private gliding: boolean; // the glider owns velocity and heading

  private readonly ownMaps: Map<
    THREE.MeshStandardMaterial,
    THREE.Texture | null
  >;
  private isHoppingBack: boolean; // a jump away from the enemy she still faces
  private hasLaunched: boolean; // the jump's upward kick was given, once the clip's feet left the ground
  public readonly root: THREE.Object3D;
  public readonly position: THREE.Vector3;
  public readonly dissolve: PlayerDissolve; // shrine travel burn and gather
  public readonly fade: PlayerFade;
  public readonly events: EventEmitter<PlayerEvents>;
  public readonly buffs: PlayerBuffs;
  public isSwordOut: boolean;
  public isControlLocked: boolean;
  public isHeldStill: boolean; // cannot walk or jump, while she studies the maze map
  public talkFace: FaceName | null; // her face while she talks to Yuta, and in the boat opening
  public isCollapsing: boolean; // plays the fall of a death without being one
  public steering: number | null; // where the player steers her, null with no key held
  public isMoving: boolean;
  public isSprinting: boolean;
  public isJumping: boolean;
  public isAiming: boolean;

  public constructor({
    scene,
    physics,
    heightField,
    input,
    model,
    faces,
    spawn,
    spawnYaw,
    spawnSwimming,
    vitals,
  }: PlayerSetup) {
    this.scene = scene;
    this.physics = physics;
    this.heightField = heightField;
    this.input = input;
    this.root = model.scene;
    this.boatStance = new PlayerBoatStance(this.root);
    this.animation = new PlayerAnimation(this.root, model.animations);
    this.ground = new PlayerGround(physics, heightField);
    this.slide = new PlayerSlide(heightField);
    this.stairs = new PlayerStairs(physics);
    this.untangle = new PlayerUntangle(physics);
    this.moveAngle = 0;
    this.swim = new PlayerSwim();
    this.stamina = new PlayerStamina();
    this.health = new PlayerHealth();
    this.buffs = new PlayerBuffs();
    this.setVitals(vitals);
    this.swim.isSwimming = spawnSwimming;
    this.knockback = new PlayerKnockback();
    this.face = new PlayerFace(this.root, faces);
    this.hair = new PlayerHair(this.root);
    this.hurtFlash = new HurtFlash(this.root);
    this.dissolve = new PlayerDissolve(this.root);
    this.fade = new PlayerFade(this.root);
    this.isSwordOut = false;
    this.isControlLocked = false;
    this.isHeldStill = false;
    this.talkFace = null;
    this.isCollapsing = false;
    this.colliderView = new PlayerColliderView(scene);
    this.staminaUse = {
      sprinting: false,
      climbing: false,
      swimming: false,
      swimSprinting: false,
      gliding: false,
      treading: false,
    };
    this.spineBones = ARCHERY.bones.spine.map((name) => this.bone(name));
    this.chestPosition = new THREE.Vector3();
    this.bendAxis = new THREE.Vector3();
    this.bendRotation = new THREE.Quaternion();
    this.parentRotation = new THREE.Quaternion();
    this.localBend = new THREE.Quaternion();
    this.spawn = spawn.clone();
    this.hallSpawn = null;
    this.position = spawn.clone();
    this.body = this.createBody(spawn);
    this.centre = new THREE.Vector3();
    this.velocity = { x: 0, y: 0, z: 0 };
    this.yaw = spawnYaw;
    this.previousYaw = spawnYaw;
    this.root.rotation.y = spawnYaw;
    this.inputX = 0;
    this.inputZ = 0;
    this.archeryParams = null;
    this.gait = Player.FREE_GAIT;
    this.drive = null;
    this.steering = null;
    this.aimFacingLock = true;
    this.inBoat = false;
    this.isThrilled = false;
    this.riding = false;
    this.gliding = false;
    this.isMoving = false;
    this.isSprinting = false;
    this.isJumping = false;
    this.isHoppingBack = false;
    this.hasLaunched = false;
    this.wasAirborne = false;
    this.coyoteLeft = 0;
    this.bufferLeft = 0;
    this.wasJumpHeld = false;
    this.isAiming = false;
    this.events = new EventEmitter();

    this.ownMaps = new Map();
    this.setModel();
    this.setEvents();
    this.update(1, 0);
  }

  public get isTryingToSprintOnLand(): boolean {
    return this.isMoving && this.isHeld('sprint') && !this.swim.isSwimming;
  }

  public get darkness(): number {
    return this.health.darkness;
  }

  public get hearts(): number {
    return this.health.value;
  }

  public get goldHearts(): number {
    return this.health.gold;
  }

  public get vitals(): { hearts: number; gold: number } {
    const { isDowned, value, gold } = this.health;
    return {
      hearts: isDowned || value <= 0 ? PLAYER.health.max : value,
      gold,
    };
  }

  public get bonusRings(): number {
    return this.stamina.bonusRings;
  }

  public get staminaFraction(): number {
    return this.stamina.fraction;
  }

  public get isExhausted(): boolean {
    return this.stamina.isExhausted;
  }

  public get isGrounded(): boolean {
    return this.ground.isGrounded;
  }

  public get isSwimming(): boolean {
    return this.swim.isSwimming;
  }

  public get rigidBody(): InterpolatedBody {
    return this.body;
  }

  public get isInBoat(): boolean {
    return this.inBoat;
  }

  public get isRiding(): boolean {
    return this.riding;
  }

  public get isCarried(): boolean {
    return this.inBoat || this.riding;
  }

  public get isGliding(): boolean {
    return this.gliding;
  }

  public get isFalling(): boolean {
    return this.ground.isFalling;
  }

  public get isSlipping(): boolean {
    return this.slide.isSlipping;
  }

  public get isDowned(): boolean {
    return this.health.isDowned;
  }

  public get downTime(): number | null {
    return this.health.downTime;
  }

  public get isCollapsed(): boolean {
    return this.health.isCollapsed;
  }

  public get facing(): number {
    return this.yaw;
  }

  public get isBowOut(): boolean {
    return this.archeryParams !== null;
  }

  public get isAtLever(): boolean {
    return this.inBoat && !this.isBowOut && this.boatStance.isSeated;
  }

  public get canAim(): boolean {
    if (this.inBoat) return this.boatStance.isStanding;
    return !this.isJumping;
  }

  public get isBowInHand(): boolean {
    if (this.inBoat) return this.boatStance.isBowInHand;
    return this.isBowOut;
  }

  public get swordPose(): PlayerSword {
    return this.animation.sword;
  }

  public get timeToLand(): number {
    return this.timeToGround();
  }

  public get feetClearance(): number {
    return Math.min(this.ground.clearance, this.terrainClearance);
  }

  public get terrainClearance(): number {
    const centre = this.body.body.translation();
    return (
      centre.y -
      PLAYER.height / 2 -
      this.heightField.getHeight(centre.x, centre.z)
    );
  }

  public get groundCollider(): number | null {
    return this.ground.isAirborne ? null : this.ground.hit.colliderHandle;
  }

  public get isAirborne(): boolean {
    return this.ground.isAirborne;
  }

  public get isOnTerrain(): boolean {
    return this.ground.isOnTerrain;
  }

  public get groundHit(): RayHit {
    return this.ground.hit;
  }

  public get isLaunched(): boolean {
    return this.ground.isLaunched;
  }

  public get clipName(): PlayerClip | null {
    return this.animation.current;
  }

  public set isIndoors(indoors: boolean) {
    this.ground.isIndoors = indoors;
    this.stairs.isIndoors = indoors;
    if (indoors) this.ground.resetFall();
  }

  public get isDrawComplete(): boolean {
    return this.isAiming && this.animation.current !== 'arrowDraw';
  }

  public get baseMaps(): ReadonlyMap<THREE.Material, THREE.Texture | null> {
    return this.ownMaps;
  }

  public canEat(food: FoodEffect): boolean {
    const { health, stamina } = this;
    if (health.isDowned) return false;
    return (
      (food.hearts > 0 && health.value < PLAYER.health.max) ||
      (food.refills && !stamina.isFull) ||
      (food.gold && health.gold < PLAYER.health.goldMax) ||
      (food.stamina > 0 && !stamina.isBonusFull) ||
      this.buffs.fit(food.buffs).kept.length > 0
    );
  }

  public eat(food: FoodEffect): BuffFit | null {
    if (this.health.isDowned) return null;
    this.health.heal(food.hearts, food.gold);
    if (food.stamina > 0) this.stamina.addBonus(food.stamina);
    if (food.refills) this.stamina.refill();
    this.face.cheer();
    return this.buffs.add(food.buffs, food.name);
  }

  public bone(name: string): THREE.Object3D {
    const bone = this.root.getObjectByName(name);
    if (!bone) throw new Error(`Inyo bone "${name}" is missing`);
    return bone;
  }

  public wearOutfit(
    outfit: OutfitAsset | null,
    texture: THREE.Texture | null,
  ): void {
    this.face.wear(outfit);
    for (const [material, own] of this.ownMaps) {
      const map = texture ?? own;
      if (material.map === map) continue;
      if (!material.map !== !map) material.needsUpdate = true;
      material.map = map;
    }
  }

  public coverWorn(worn: THREE.Object3D): void {
    this.hurtFlash.cover(worn);
    this.dissolve.cover(worn);
    this.fade.cover(worn);
  }

  public setFireLight(strength: number): void {
    this.hurtFlash.setFireLight(strength);
  }

  public teleport(feet: THREE.Vector3, yaw?: number): void {
    if (yaw !== undefined) {
      this.yaw = yaw;
      this.previousYaw = yaw;
      this.root.rotation.y = yaw;
    }
    this.body.body.setTranslation(
      { x: feet.x, y: feet.y + PLAYER.height / 2, z: feet.z },
      true,
    );
    this.velocity.x = 0;
    this.velocity.y = 0;
    this.velocity.z = 0;
    this.body.body.setLinvel(this.velocity, true);
    this.body.snap();
    this.stairs.settle();
    this.untangle.clear();
    this.position.copy(feet);
  }

  public takeHit(damage: number, fromX: number, fromZ: number): boolean {
    if (this.inBoat || this.gliding || this.swim.isSwimming) return false;
    if (!this.health.takeHit(damage * this.buffs.scale('guard'))) return false;
    this.buffs.trigger('guard');
    if (this.riding) return true;
    const awayX = this.position.x - fromX;
    const awayZ = this.position.z - fromZ;
    if (Math.hypot(awayX, awayZ) < 1e-4) {
      this.knockback.start(-Math.sin(this.yaw), -Math.cos(this.yaw));
    } else {
      this.knockback.start(awayX, awayZ);
    }
    return true;
  }

  public hurt(damage: number): boolean {
    if (!this.health.isDowned) {
      this.health.hurt(damage * this.buffs.scale('guard'));
      this.buffs.trigger('guard');
    }
    return !this.health.isDowned;
  }

  public sting(damage: number): void {
    if (!this.health.isImmune) this.hurt(damage);
  }

  public setHallSpawn(feet: THREE.Vector3 | null, yaw = 0): void {
    this.hallSpawn = feet ? { feet: feet.clone(), yaw } : null;
  }

  public learnRiding(clips: readonly THREE.AnimationClip[]): void {
    this.animation.learnRiding(clips);
  }

  public setDrive(drive: PlayerDrive | null): void {
    this.drive = drive;
  }

  public setGait(gait: PlayerGait | null): void {
    this.gait = gait ?? Player.FREE_GAIT;
    this.animation.stride = this.gait.stride;
  }

  public canSpend(stamina: number): boolean {
    return this.stamina.canSpend(stamina);
  }

  public spendStamina(amount: number, restTime: number): void {
    this.stamina.spend(amount, restTime);
  }

  public setArcheryMode(params: Readonly<ArcheryParams> | null): void {
    this.archeryParams = params;
    if (!params) this.isAiming = false;
  }

  public setAiming(aiming: boolean): void {
    this.isAiming = aiming;
  }

  public setAimFacingLock(locked: boolean): void {
    this.aimFacingLock = locked;
  }

  public holdTorch(raise: number, low: number): void {
    this.animation.hold.raise = raise;
    this.animation.hold.low = low;
  }

  public playDraw(): void {
    if (this.health.isDowned) return;
    this.animation.play('arrowDraw', ARCHERY.drawFadeTime, true);
  }

  public playRecoil(): void {
    if (this.health.isDowned) return;
    this.animation.play('arrowRecoil', ARCHERY.recoilFadeTime, true);
  }

  public cancelDraw(): void {
    if (this.animation.current !== 'arrowDraw') return;
    this.animation.play(this.restingClip());
  }

  public syncAimFacing(
    point: THREE.Vector3 | null,
    cameraYaw: number,
    cameraPitch: number,
  ): void {
    const params = this.archeryParams;
    if (this.isJumping || !params) return;
    if (!this.inBoat && !this.isFacingAim()) return;

    let aimYaw = cameraYaw;
    let aimPitch = cameraPitch;
    if (point) {
      const chest = this.chestPosition.set(
        this.position.x,
        this.position.y + ARCHERY.aimCamera.height,
        this.position.z,
      );
      const dx = point.x - chest.x;
      const dz = point.z - chest.z;
      aimYaw = Math.atan2(dx, dz);
      aimPitch = Math.atan2(point.y - chest.y, Math.hypot(dx, dz));
    }

    if (this.inBoat) {
      this.boatStance.aimAt(aimYaw, aimPitch);
      return;
    }
    aimYaw += params.aimYawOffset;
    this.root.rotation.y = aimYaw;
    this.yaw = aimYaw;
    this.previousYaw = aimYaw;
    this.bendSpine(aimPitch + params.aimPitchOffset, aimYaw, params);
  }

  public enterBoat(boatYaw: number): void {
    this.inBoat = true;
    this.isThrilled = false;
    this.beginCarry();
    this.boatStance.enter(this.animation, boatYaw);
  }

  public holdMap(map: PlayerMap | null): void {
    this.boatStance.holdMap(map);
  }

  public rideBoat(ride: BoatRide, delta: number): void {
    const { boatStance, root } = this;
    this.animation.tired.isTired = false;
    boatStance.update(
      ride,
      this.animation,
      delta,
      this.isBowOut,
      this.isAiming,
    );
    this.yaw = boatStance.yaw;
    this.previousYaw = this.yaw;
    this.carryTo(root.position);
    this.enjoySpeed(ride.speed / BOAT.maxSpeed);
  }

  public mount(): void {
    this.riding = true;
    this.isSprinting = false;
    this.slide.release();
    this.ground.resetFall();
    this.beginCarry();
  }

  public ride(
    seat: THREE.Vector3,
    rotation: THREE.Quaternion,
    yaw: number,
    clip: PlayerClip,
    phase: number,
    pose: RiderPoseConfig | null,
  ): void {
    this.root.position.copy(seat);
    this.carryTo(seat);
    this.root.quaternion.copy(rotation);
    this.yaw = yaw;
    this.previousYaw = yaw;
    this.animation.follow(clip, phase);
    this.animation.seat.pose = pose;
  }

  public dismount(feet: THREE.Vector3, yaw: number): void {
    this.riding = false;
    this.animation.seat.pose = null;
    this.root.rotation.set(0, yaw, 0);
    this.endCarry(feet);
  }

  public restStamina(delta: number): void {
    const use = this.staminaUse;
    use.sprinting = false;
    use.climbing = false;
    use.swimming = false;
    use.swimSprinting = false;
    use.treading = false;
    use.gliding = false;
    this.stamina.update(delta, use, this.buffs.scale('steady'));
  }

  public leaveBoat(feet: THREE.Vector3): void {
    this.inBoat = false;
    this.boatStance.leave();
    this.root.rotation.set(0, this.yaw, 0);
    this.endCarry(feet);
  }

  public launch(velocity: { x: number; y: number; z: number }): void {
    this.body.body.setLinvel(velocity, true);
    this.ground.beginAirLaunch();
  }

  public startGliding(yaw: number): void {
    this.gliding = true;
    this.isJumping = false;
    this.isMoving = false;
    this.isSprinting = false;
    this.ground.resetFall();
    this.slide.release();
    this.root.rotation.x = 0;
    this.steerGlide(yaw);
    this.animation.play('hanging');
  }

  public steerGlide(yaw: number): void {
    this.yaw = yaw;
    this.previousYaw = yaw;
    this.root.rotation.y = yaw;
  }

  public bankGlide(roll: number): void {
    this.root.rotation.z = roll;
  }

  public stopGliding(): void {
    this.gliding = false;
    this.previousYaw = this.yaw;
    this.root.rotation.z = 0;
  }

  public setPush(x: number, z: number): void {
    this.knockback.setPush(x, z);
  }

  public showCollider(show: boolean): void {
    this.colliderView.show(show);
  }

  public fixedUpdate(cameraYaw: number, fixedDelta: number): void {
    if (this.isCarried) return;
    if (this.gliding) {
      this.senseWhileGliding(fixedDelta);
      if (!this.health.isDowned) this.updateStamina(fixedDelta);
      return;
    }
    this.knockback.strip(this.body.body);
    this.move(cameraYaw, fixedDelta);
    if (this.health.isDowned) this.knockback.stop();
    else this.knockback.apply(this.body.body, fixedDelta);
    if (!this.health.isDowned) this.updateStamina(fixedDelta);
  }

  public afterPhysicsStep(fixedDelta: number): void {
    if (this.isCarried || this.gliding) {
      this.stairs.settle();
      this.untangle.clear();
      return;
    }
    const { isOnStairs, velocity } = this;
    this.untangle.update(
      this.body.body,
      this.moveAngle,
      this.isMoving &&
        Math.hypot(velocity.x, velocity.z) > PLAYER.untangle.minSpeed,
      this.ground.isGrounded,
      fixedDelta,
    );
    this.stairs.smooth(
      this.body.body,
      Math.sin(this.moveAngle),
      Math.cos(this.moveAngle),
      isOnStairs && this.isMoving,
      isOnStairs,
      fixedDelta,
    );
  }

  public viewFrom(
    camera: THREE.Vector3,
    delta: number,
    outdoorWind: HairWind | null,
  ): void {
    this.hair.update(delta, outdoorWind, this.swim.isSwimming);
    this.fade.update(this.position, camera, delta);
  }

  public update(alpha: number, delta: number): void {
    this.buffs.update(delta);
    this.health.update(delta, this.buffs.scale('mending'));
    this.updateBuffUse();
    this.hurtFlash.set(this.health.flash);
    this.face.update(this.expression, delta);
    if (this.inBoat) return;
    if (this.riding) {
      this.animation.tired.isTired = false;
      this.animation.update(delta);
      return;
    }
    this.body.getPosition(alpha, this.centre);
    this.colliderView.update(this.centre);
    this.position.set(
      this.centre.x,
      this.centre.y - PLAYER.height / 2 + this.stairs.shownLift(alpha),
      this.centre.z,
    );
    this.root.position.copy(this.position);
    if (!this.isJumping) {
      if (!this.isFacingAim()) {
        this.root.rotation.y = lerpAngle(this.previousYaw, this.yaw, alpha);
      }
      this.root.rotation.x = this.swim.isSwimming ? PLAYER.swim.pitch : 0;
    }

    const next = this.clip();
    const landing = this.animation.current === 'jumpInPlace' && next === 'idle';
    this.animation.play(
      next,
      landing ? PLAYER.jumpLandingFadeTime : PLAYER.crossfadeTime,
    );

    this.animation.setPace(this.tiredMultiplier(this.swim.isSwimming));
    this.animation.tired.isStanding =
      next === 'idle' && !this.animation.sword.isAttacking;
    this.animation.canFidget =
      next === 'idle' &&
      !this.isSwordOut &&
      !this.isControlLocked &&
      !this.stamina.isExhausted &&
      this.animation.hold.raise <= 0;
    this.animation.tired.isTired =
      this.stamina.isExhausted &&
      !this.animation.sword.isAttacking &&
      !this.swim.isSwimming &&
      !this.gliding &&
      !this.health.isDowned;
    this.animation.update(delta);
  }

  public destroy(): void {
    this.events.destroy();
    this.physics.removeBody(this.body);
    this.animation.destroy();
    this.health.destroy();
    this.buffs.destroy();
    this.colliderView.destroy();
    this.dissolve.destroy();
    this.scene.remove(this.root);
  }

  private setVitals(vitals: PlayerSetup['vitals']): void {
    if (vitals) this.health.load(vitals.hearts, vitals.gold);
  }

  private beginCarry(): void {
    this.isJumping = false;
    this.swim.isSwimming = false;
    this.isMoving = false;
    this.root.rotation.x = 0;
    this.body.body.setBodyType(
      RAPIER.RigidBodyType.KinematicPositionBased,
      true,
    );
  }

  private carryTo(feet: THREE.Vector3): void {
    this.position.copy(feet);
    this.centre.set(feet.x, feet.y + PLAYER.height / 2, feet.z);
    this.body.body.setTranslation(this.centre, true);
    this.colliderView.update(this.centre);
  }

  private enjoySpeed(share: number): void {
    const { from, over } = Player.BOAT_THRILL;
    if (share > from && !this.isThrilled) {
      this.isThrilled = true;
      this.face.cheer();
    } else if (share < over) this.isThrilled = false;
  }

  private endCarry(feet: THREE.Vector3): void {
    this.animation.play('idle');
    this.yaw = this.root.rotation.y;
    this.body.body.setBodyType(RAPIER.RigidBodyType.Dynamic, true);
    this.teleport(feet, this.yaw);
    this.root.position.copy(feet);
  }

  private senseWhileGliding(fixedDelta: number): void {
    this.previousYaw = this.yaw;
    this.ground.sense(this.body.body);
    this.swim.update(this.body.body, this.ground.hit, fixedDelta);
    this.ground.updateGrounded(this.swim.isSwimming);
    this.health.trackFall(this.position.y, this.ground.isGrounded, true);
  }

  private move(cameraYaw: number, fixedDelta: number): void {
    this.previousYaw = this.yaw;
    this.ground.sense(this.body.body);
    this.swim.update(this.body.body, this.ground.hit, fixedDelta);
    this.ground.updateGrounded(this.swim.isSwimming);
    if (this.swim.isSwimming) this.isJumping = false;
    this.health.trackFall(
      this.position.y,
      this.ground.isGrounded,
      this.swim.isSwimming,
    );
    this.updateJump(fixedDelta);
    this.launchJump();
    this.trackTouchdown();
    const isSwimming = this.swim.isSwimming;

    const current = this.body.body.linvel();
    this.velocity.x = 0;
    this.velocity.y = current.y;
    this.velocity.z = 0;

    const { drive } = this;
    if (
      this.animation.current === 'jumpInPlace' &&
      !this.isMoving &&
      !drive &&
      !this.isHopping
    ) {
      this.animation.fitToFlight(this.timeToGround());
      this.body.body.setLinvel(this.velocity, true);
      return;
    }

    this.slide.beginStep();
    this.ground.updateFalling(
      this.body.body,
      this.isJumping || this.slide.isLatched || isSwimming,
    );

    const inputX = Number(this.isHeld('left')) - Number(this.isHeld('right'));
    const inputZ =
      Number(this.isHeld('forward')) - Number(this.isHeld('backward'));
    this.inputX = inputX;
    this.inputZ = inputZ;
    const isSteered = inputX !== 0 || inputZ !== 0;
    this.steering = isSteered ? Math.atan2(inputX, inputZ) + cameraYaw : null;
    const step = drive?.speed ?? null;
    this.isMoving = step === null ? isSteered : step > 0;
    this.isSprinting =
      !drive &&
      this.isMoving &&
      this.isHeld('sprint') &&
      this.stamina.canSprint &&
      this.gait.canSprint;
    const stepAngle = step === null ? null : drive?.yaw;
    const moveAngle = stepAngle ?? this.steering ?? this.yaw;
    if (this.isMoving) this.moveAngle = moveAngle;
    if (drive) this.turnToward(drive.yaw, fixedDelta);
    const facingAim = this.isFacingAim();
    const isFacingKept = facingAim || drive !== null || this.isHopping;
    if (facingAim && this.archeryParams) {
      this.turnToward(cameraYaw + this.archeryParams.aimYawOffset, fixedDelta);
    }

    const isOnTerrain = this.ground.isOnTerrain;
    const isAirJump =
      this.isJumping && this.hasLaunched && this.ground.isAirborne;
    if (
      !this.isJumping &&
      !isSwimming &&
      isOnTerrain &&
      this.slide.slide(
        this.body.body,
        current,
        this.isMoving,
        moveAngle,
        fixedDelta,
        this.velocity,
      )
    ) {
      if (this.isMoving && !isFacingKept) {
        this.turnToward(this.slide.slideYaw, fixedDelta);
      }
      this.body.body.setLinvel(this.velocity, true);
      return;
    }

    if (this.isMoving) {
      this.slide.startWalking();
      if (!isFacingKept) this.turnToward(moveAngle, fixedDelta);
      const directionX = Math.sin(moveAngle);
      const directionZ = Math.cos(moveAngle);
      if (
        isSwimming ||
        !isOnTerrain ||
        !this.slide.blockClimb(
          this.body.body,
          directionX,
          directionZ,
          !this.stamina.isExhausted,
          this.velocity,
        )
      ) {
        const pace =
          step ??
          PLAYER.walkSpeed *
            this.gaitMultiplier() *
            (isSwimming ? 1 : this.gait.pace);
        const speed =
          pace *
          this.tiredMultiplier(isSwimming) *
          (isSwimming
            ? PLAYER.swim.speedMultiplier * this.buffs.scale('swim')
            : 1);
        this.velocity.x = directionX * speed;
        this.velocity.z = directionZ * speed;
        if (!isSwimming && !this.isJumping && isOnTerrain) {
          this.velocity.y = this.followDownhill(current.y, speed);
        }
        if (isSwimming || (isOnTerrain && this.slide.isClimbing)) {
          this.velocity.y = this.slide.climbLift(
            this.body.body,
            directionX,
            directionZ,
            speed,
            this.velocity.y,
          );
        }
        if (this.isOnStairs)
          this.velocity.y = this.stairs.walk(
            this.body.body,
            directionX,
            directionZ,
            speed,
            this.velocity.y,
          );
      }
    } else if ((this.ground.isLaunched || isAirJump) && !isSwimming) {
      this.velocity.x = current.x;
      this.velocity.z = current.z;
    } else if (!isSwimming) {
      this.slide.coast(
        this.body.body,
        current,
        fixedDelta,
        this.velocity,
        isOnTerrain,
      );
      if (this.isOnStairs)
        this.velocity.y = this.stairs.stand(this.body.body, this.velocity.y);
    }

    if (isAirJump) this.steerInAir(current, fixedDelta);
    this.animation.fitToFlight(this.timeToGround());
    this.body.body.setLinvel(this.velocity, true);
  }

  private get expression(): FaceName {
    const { animation, health } = this;
    if (health.isDowned || health.isCollapsed || this.isCollapsing)
      return 'shut';
    if (health.flash > 0) return 'hurt';
    if (this.talkFace) return this.talkFace;
    if (animation.sword.isAttacking) return 'attack';
    if (this.isAiming || animation.current === 'arrowRecoil') return 'aim';
    if (this.face.isHappy) return 'happy';
    if (animation.current === 'falling') return 'surprised';
    if (this.stamina.isExhausted) return 'tired';
    return this.isSwordOut ? 'alert' : 'calm';
  }

  private get isHopping(): boolean {
    return this.isJumping && this.isHoppingBack;
  }

  private get isOnStairs(): boolean {
    const { ground } = this;
    return (
      (ground.isIndoors || !this.swim.isSwimming) &&
      !this.isJumping &&
      !ground.isLaunched &&
      !ground.isFalling &&
      ground.clearance < PLAYER.stairs.drop &&
      this.stairs.isBeside(
        this.body.body,
        Math.sin(this.moveAngle),
        Math.cos(this.moveAngle),
      )
    );
  }

  private updateBuffUse(): void {
    const { buffs, staminaUse } = this;
    const isSwimming = this.swim.isSwimming;
    buffs.use('swim', isSwimming && this.isMoving);
    buffs.use('fleet', this.isSprinting && !isSwimming && this.isMoving);
    buffs.use(
      'steady',
      staminaUse.sprinting ||
        staminaUse.climbing ||
        staminaUse.swimming ||
        staminaUse.swimSprinting ||
        staminaUse.gliding,
    );
    buffs.use('soar', this.gliding);
    buffs.use(
      'mending',
      !this.health.isDowned && this.health.value < PLAYER.health.max,
    );
  }

  private gaitMultiplier(): number {
    const params = this.archeryParams;
    if (!params)
      return this.isSprinting
        ? PLAYER.sprintMultiplier * this.buffs.scale('fleet')
        : 1;
    const gait = this.isSprinting
      ? ARCHERY.sprintMultiplier
      : ARCHERY.walkMultiplier;
    return this.isAiming ? gait * params.aimMoveSpeedMultiplier : gait;
  }

  private isFacingAim(): boolean {
    return this.isAiming && this.aimFacingLock && !this.health.isDowned;
  }

  private tiredMultiplier(isSwimming: boolean): number {
    if (!this.stamina.isExhausted) return 1;
    return isSwimming
      ? PLAYER.stamina.swimTiredSpeed
      : PLAYER.stamina.tiredSpeed;
  }

  private updateStamina(fixedDelta: number): void {
    const isSwimming = this.swim.isSwimming;
    const use = this.staminaUse;
    use.sprinting = this.isSprinting && !isSwimming;
    use.climbing = this.slide.isClimbing && this.isMoving;
    use.swimming = isSwimming && this.isMoving;
    use.swimSprinting = isSwimming && this.isSprinting;
    use.treading = isSwimming && !this.isMoving;
    use.gliding = this.gliding;
    this.stamina.update(fixedDelta, use, this.buffs.scale('steady'));
  }

  private clip(): PlayerClip {
    const current = this.animation.current;
    if (this.gliding) return 'hanging';
    const isFalling = this.health.isCollapsed || this.isCollapsing;
    if (isFalling && !this.swim.isSwimming) {
      if (current === 'death' || current === 'arrowDeath') return current;
      return this.archeryParams ? 'arrowDeath' : 'death';
    }
    if (this.isJumping && current) return current;
    if (this.swim.isSwimming)
      return this.isMoving && this.isSprinting ? 'swimSprint' : 'swim';
    if (current === 'arrowDraw' || current === 'arrowRecoil') return current;
    const archery = this.archeryParams !== null;
    if (archery && this.isAiming) {
      return this.isMoving ? this.aimWalkClip() : 'arrowAimIdle';
    }
    if (this.ground.isFalling) return 'falling';
    if (this.slide.isSlipping) return 'slipping';
    if (!this.isMoving) return archery ? 'arrowIdle' : 'idle';
    if (archery) return this.isSprinting ? 'arrowRun' : 'arrowWalk';
    return this.isSprinting ? 'sprint' : 'run';
  }

  private aimWalkClip(): PlayerClip {
    if (Math.abs(this.inputZ) >= Math.abs(this.inputX)) {
      return this.inputZ >= 0 ? 'arrowAimForward' : 'arrowAimBackward';
    }
    return this.inputX > 0 ? 'arrowAimLeft' : 'arrowAimRight';
  }

  private restingClip(): PlayerClip {
    if (this.swim.isSwimming) return 'swim';
    return this.archeryParams ? 'arrowIdle' : 'idle';
  }

  private bendSpine(
    pitch: number,
    yaw: number,
    params: Readonly<ArcheryParams>,
  ): void {
    const max = params.aimBendMaxAngle;
    const total = THREE.MathUtils.clamp(
      pitch * params.aimBendStrength,
      -max,
      max,
    );
    this.bendAxis.set(Math.cos(yaw), 0, -Math.sin(yaw));
    this.bendRotation.setFromAxisAngle(
      this.bendAxis,
      -total / this.spineBones.length,
    );
    for (const bone of this.spineBones) {
      if (!bone.parent) continue;
      bone.parent.getWorldQuaternion(this.parentRotation);
      this.localBend
        .copy(this.parentRotation)
        .invert()
        .multiply(this.bendRotation)
        .multiply(this.parentRotation);
      bone.quaternion.premultiply(this.localBend);
    }
  }

  private updateJump(fixedDelta: number): void {
    if (this.health.isDowned) {
      this.isJumping = false;
      this.bufferLeft = 0;
      return;
    }
    const isHeld = this.isHeld('jump');
    if (isHeld && !this.wasJumpHeld) this.bufferLeft = PLAYER.jumpBufferTime;
    else this.bufferLeft = Math.max(0, this.bufferLeft - fixedDelta);
    this.wasJumpHeld = isHeld;
    if (this.ground.isGrounded && !this.isJumping) {
      this.coyoteLeft = PLAYER.jumpCoyoteTime;
    } else this.coyoteLeft = Math.max(0, this.coyoteLeft - fixedDelta);

    if (
      (!isHeld && this.bufferLeft <= 0) ||
      this.isAiming ||
      this.isJumping ||
      this.swim.isSwimming ||
      this.slide.isSlipping ||
      this.stamina.isExhausted ||
      this.coyoteLeft <= 0
    ) {
      return;
    }

    this.isJumping = true;
    this.isHoppingBack =
      this.drive !== null &&
      this.isMoving &&
      Math.abs(shortestAngle(this.yaw, this.moveAngle)) > Math.PI / 2;
    this.hasLaunched = false;
    this.coyoteLeft = 0;
    this.bufferLeft = 0;
    this.ground.resetFall();
    this.events.emit('jumped', { moving: this.isMoving });
    this.animation.play(
      this.isMoving && !this.isHoppingBack ? 'jumpMoving' : 'jumpInPlace',
      PLAYER.jumpFadeTime,
      true,
    );
  }

  private launchJump(): void {
    const clip = this.animation.current;
    if (!this.isJumping || this.hasLaunched || !clip) return;
    if (!this.animation.hasTakenOff(clip)) return;

    this.hasLaunched = true;
    const height =
      clip === 'jumpMoving' ? PLAYER.jumpHeightMoving : PLAYER.jumpHeight;
    const current = this.body.body.linvel();
    this.velocity.x = current.x;
    this.velocity.y = Math.sqrt(2 * -PHYSICS.gravity * height);
    this.velocity.z = current.z;
    this.body.body.setLinvel(this.velocity, true);
  }

  private trackTouchdown(): void {
    const isAirborne = this.ground.isAirborne;
    if (this.isJumping && this.hasLaunched && this.wasAirborne && !isAirborne) {
      this.events.emit('jumpLanded', { moving: this.isMoving });
    }
    this.wasAirborne = isAirborne;
  }

  private timeToGround(): number {
    if (!this.hasLaunched || !this.ground.isAirborne) return 0;
    const gravity = -PHYSICS.gravity;
    const rise = this.body.body.linvel().y;
    const drop = Math.max(0, this.ground.clearance);
    return (rise + Math.sqrt(rise * rise + 2 * gravity * drop)) / gravity;
  }

  private steerInAir(current: RAPIER.Vector, fixedDelta: number): void {
    const blend = 1 - Math.exp(-PLAYER.jumpAirControl * fixedDelta);
    this.velocity.x = current.x + (this.velocity.x - current.x) * blend;
    this.velocity.z = current.z + (this.velocity.z - current.z) * blend;
  }

  private isHeld(action: Action): boolean {
    return (
      !this.health.isDowned &&
      !this.isControlLocked &&
      !this.isHeldStill &&
      this.input.isHeld(action)
    );
  }

  private readonly onRegen = (): void => {
    this.buffs.trigger('mending');
  };

  private readonly respawn = (): void => {
    if (this.hallSpawn) this.teleport(this.hallSpawn.feet, this.hallSpawn.yaw);
    else this.teleport(this.spawn);
    this.health.restore();
    this.buffs.clear();
    this.events.emit('respawned');
  };

  private setModel(): void {
    this.root.rotation.order = 'YXZ';
    this.root.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      child.castShadow = true;
      child.receiveShadow = true;
      child.frustumCulled = false;
      if (child.material instanceof THREE.MeshStandardMaterial) {
        child.material.side = THREE.FrontSide;
        this.ownMaps.set(child.material, child.material.map);
      }
    });
    this.scene.add(this.root);
  }

  private setEvents(): void {
    this.animation.events.on('finished', this.handleClipFinished);
    this.health.events.on('respawn', this.respawn);
    this.health.events.on('regen', this.onRegen);
  }

  private readonly handleClipFinished = (clip: PlayerClip): void => {
    if (clip === 'jumpInPlace' || clip === 'jumpMoving') this.isJumping = false;
    if (clip === 'arrowDraw' || clip === 'arrowRecoil') {
      this.animation.play(
        this.swim.isSwimming
          ? 'swim'
          : this.isAiming
            ? 'arrowAimIdle'
            : 'arrowIdle',
      );
    }
  };

  private createBody(spawn: THREE.Vector3): InterpolatedBody {
    const body = this.physics.addBody(
      RAPIER.RigidBodyDesc.dynamic()
        .setTranslation(spawn.x, spawn.y + PLAYER.height / 2, spawn.z)
        .setLinearDamping(PLAYER.linearDamping)
        .lockRotations()
        .setCcdEnabled(true),
    );
    if (!body || !this.physics.world) {
      throw new Error('Player needs a loaded physics world');
    }

    this.physics.world.createCollider(
      RAPIER.ColliderDesc.capsule(
        PLAYER.height / 2 - PLAYER.radius,
        PLAYER.radius,
      )
        .setFriction(PLAYER.friction)
        .setRestitution(0)
        .setDensity(PLAYER.density),
      body.body,
    );
    this.physics.addTerrainPatch(body, this.heightField, this.position);
    return body;
  }

  private followDownhill(verticalSpeed: number, speed: number): number {
    const centre = this.body.body.translation();
    const groundHere = this.heightField.getHeight(centre.x, centre.z);
    const feetAboveGround = centre.y - PLAYER.height / 2 - groundHere;
    if (feetAboveGround >= PLAYER.maxStepHeight * 2) return verticalSpeed;

    const lookAheadTime = PLAYER.radius / speed;
    const groundAhead = this.heightField.getHeight(
      centre.x + this.velocity.x * lookAheadTime,
      centre.z + this.velocity.z * lookAheadTime,
    );
    const groundSpeed = (groundAhead - groundHere) / lookAheadTime;
    return groundSpeed < 0
      ? Math.min(verticalSpeed, groundSpeed)
      : verticalSpeed;
  }

  private turnToward(targetYaw: number, fixedDelta: number): void {
    const remaining = shortestAngle(this.yaw, targetYaw);
    if (Math.abs(remaining) <= Player.SNAP_ANGLE) return;

    const turn = PLAYER.turnSpeed * fixedDelta;
    this.yaw =
      Math.abs(remaining) <= turn
        ? targetYaw
        : this.yaw + Math.sign(remaining) * turn;
  }
}
