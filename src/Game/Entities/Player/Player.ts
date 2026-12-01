import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import { PLAYER } from '../../../Config/player';
import type { Action } from '../../../Types/input';
import type {
  PlayerClip,
  PlayerSetup,
  StaminaUse,
} from '../../../Types/player';
import type Input from '../../Core/Input';
import type InterpolatedBody from '../../Core/Physics/InterpolatedBody';
import type Physics from '../../Core/Physics/Physics';
import { lerpAngle, shortestAngle } from '../../Utils/angle';
import type HeightField from '../../World/Terrain/HeightField';
import PlayerAnimation from './PlayerAnimation';
import PlayerColliderView from './PlayerColliderView';
import PlayerGround from './PlayerGround';
import PlayerHealth from './PlayerHealth';
import PlayerHurtFlash from './PlayerHurtFlash';
import PlayerSlide from './PlayerSlide';
import PlayerStamina from './PlayerStamina';
import PlayerSwim from './PlayerSwim';

export default class Player {
  private static readonly SNAP_ANGLE = 0.01;
  private static readonly HIPS_BONE = 'mixamorigHips';
  private static readonly MIN_JUMP_RISE = 0.001; // m per frame

  private readonly scene: THREE.Scene;
  private readonly physics: Physics;
  private readonly heightField: HeightField;
  private readonly input: Input;
  private readonly animation: PlayerAnimation;
  private readonly ground: PlayerGround;
  private readonly slide: PlayerSlide;
  private readonly swim: PlayerSwim;
  private readonly stamina: PlayerStamina;
  private readonly health: PlayerHealth;
  private readonly hurtFlash: PlayerHurtFlash;
  private readonly colliderView: PlayerColliderView;
  private readonly staminaUse: StaminaUse;
  private readonly hips: THREE.Object3D;
  private readonly hipsBefore: THREE.Vector3;
  private readonly hipsAfter: THREE.Vector3;
  private readonly body: InterpolatedBody;
  private readonly spawn: THREE.Vector3;
  private readonly centre: THREE.Vector3; // interpolated capsule centre
  private readonly velocity: { x: number; y: number; z: number };
  private yaw: number; // rad, facing after the latest fixed step
  private previousYaw: number; // rad, facing before the latest fixed step

  public readonly root: THREE.Object3D; // feet at the origin, turned by yaw
  public readonly position: THREE.Vector3; // interpolated feet position
  public isMoving: boolean;
  public isSprinting: boolean;
  public isJumping: boolean;

  public constructor({
    scene,
    physics,
    heightField,
    input,
    model,
    spawn,
  }: PlayerSetup) {
    this.scene = scene;
    this.physics = physics;
    this.heightField = heightField;
    this.input = input;
    this.root = model.scene;
    this.animation = new PlayerAnimation(this.root, model.animations);
    this.ground = new PlayerGround(physics, heightField);
    this.slide = new PlayerSlide(heightField);
    this.swim = new PlayerSwim();
    this.stamina = new PlayerStamina();
    this.health = new PlayerHealth();
    this.hurtFlash = new PlayerHurtFlash(this.root);
    this.colliderView = new PlayerColliderView(scene);
    this.staminaUse = {
      sprinting: false,
      climbing: false,
      swimming: false,
      swimSprinting: false,
      treading: false,
    };
    this.hips = this.findHips();
    this.hipsBefore = new THREE.Vector3();
    this.hipsAfter = new THREE.Vector3();
    this.spawn = spawn.clone();
    this.position = spawn.clone();
    this.body = this.createBody(spawn);
    this.centre = new THREE.Vector3();
    this.velocity = { x: 0, y: 0, z: 0 };
    this.yaw = 0;
    this.previousYaw = 0;
    this.isMoving = false;
    this.isSprinting = false;
    this.isJumping = false;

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

  public get staminaFraction(): number {
    return this.stamina.fraction;
  }

  public get isGrounded(): boolean {
    return this.ground.isGrounded;
  }

  public showCollider(show: boolean): void {
    this.colliderView.show(show);
  }

  public fixedUpdate(cameraYaw: number, fixedDelta: number): void {
    this.move(cameraYaw, fixedDelta);
    if (!this.health.isDowned) this.updateStamina(fixedDelta);
  }

  public update(alpha: number, delta: number): void {
    this.health.update(delta);
    this.hurtFlash.set(this.health.flash);
    this.body.getPosition(alpha, this.centre);
    this.colliderView.update(this.centre);
    this.position.set(
      this.centre.x,
      this.centre.y - PLAYER.height / 2,
      this.centre.z,
    );
    this.root.position.copy(this.position);
    if (!this.isJumping) {
      this.root.rotation.y = lerpAngle(this.previousYaw, this.yaw, alpha);
      this.root.rotation.x = this.swim.isSwimming ? PLAYER.swim.pitch : 0;
    }

    const next = this.clip();
    const landing = this.animation.current === 'jumpInPlace' && next === 'idle';
    this.animation.play(
      next,
      landing ? PLAYER.jumpLandingFadeTime : PLAYER.crossfadeTime,
    );

    if (this.isJumping) this.hips.getWorldPosition(this.hipsBefore);
    this.animation.update(delta);
    if (this.isJumping && delta > 0) this.liftWithHips(delta);
  }

  public destroy(): void {
    this.physics.removeBody(this.body);
    this.animation.destroy();
    this.health.destroy();
    this.colliderView.destroy();
    this.scene.remove(this.root);
  }

  private move(cameraYaw: number, fixedDelta: number): void {
    this.previousYaw = this.yaw;
    this.ground.sense(this.body.body);
    this.swim.update(this.body.body, this.ground.hit, fixedDelta);
    this.ground.updateGrounded(this.swim.isSwimming);
    this.health.trackFall(
      this.position.y,
      this.ground.isGrounded,
      this.swim.isSwimming,
    );
    this.updateJump();
    const isSwimming = this.swim.isSwimming;

    const current = this.body.body.linvel();
    this.velocity.x = 0;
    this.velocity.y = current.y;
    this.velocity.z = 0;

    if (this.animation.current === 'jumpInPlace' && !this.isMoving) {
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
    this.isMoving = inputX !== 0 || inputZ !== 0;
    this.isSprinting =
      this.isMoving && this.isHeld('sprint') && this.stamina.canSprint;
    const moveAngle = Math.atan2(inputX, inputZ) + cameraYaw;

    if (
      !this.isJumping &&
      !isSwimming &&
      this.slide.slide(
        this.body.body,
        current,
        this.isMoving,
        moveAngle,
        fixedDelta,
        this.velocity,
      )
    ) {
      if (this.isMoving) this.turnToward(this.slide.slideYaw, fixedDelta);
      this.body.body.setLinvel(this.velocity, true);
      return;
    }

    if (this.isMoving) {
      this.slide.startWalking();
      this.turnToward(moveAngle, fixedDelta);
      const directionX = Math.sin(moveAngle);
      const directionZ = Math.cos(moveAngle);
      if (
        isSwimming ||
        !this.slide.blockClimb(
          this.body.body,
          directionX,
          directionZ,
          this.velocity,
        )
      ) {
        const speed =
          PLAYER.walkSpeed *
          (this.isSprinting ? PLAYER.sprintMultiplier : 1) *
          this.tiredMultiplier(isSwimming) *
          (isSwimming ? PLAYER.swim.speedMultiplier : 1);
        this.velocity.x = directionX * speed;
        this.velocity.z = directionZ * speed;
        if (!isSwimming) {
          this.velocity.y = this.followDownhill(current.y, speed);
        }
      }
    } else if (!isSwimming) {
      this.slide.coast(this.body.body, current, fixedDelta, this.velocity);
    }

    this.body.body.setLinvel(this.velocity, true);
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
    this.stamina.step(fixedDelta, use);
  }

  private clip(): PlayerClip {
    if (this.isJumping && this.animation.current) return this.animation.current;
    if (this.swim.isSwimming) return 'swim';
    if (this.ground.isFalling) return 'falling';
    if (this.slide.isSlipping) return 'slipping';
    if (!this.isMoving) return 'idle';
    return this.isSprinting ? 'sprint' : 'run';
  }

  private updateJump(): void {
    if (
      !this.isHeld('jump') ||
      this.isJumping ||
      this.swim.isSwimming ||
      this.slide.isSlipping ||
      !this.ground.isGrounded
    ) {
      return;
    }

    this.isJumping = true;
    this.animation.play(
      this.isMoving ? 'jumpMoving' : 'jumpInPlace',
      PLAYER.jumpFadeTime,
      true,
    );
  }

  private liftWithHips(delta: number): void {
    this.hips.getWorldPosition(this.hipsAfter);
    const rise = this.hipsAfter.y - this.hipsBefore.y;
    if (rise <= Player.MIN_JUMP_RISE) return;

    const current = this.body.body.linvel();
    this.velocity.x = current.x;
    this.velocity.y = rise / delta;
    this.velocity.z = current.z;
    this.body.body.setLinvel(this.velocity, true);
  }

  private isHeld(action: Action): boolean {
    return !this.health.isDowned && this.input.isHeld(action);
  }

  private readonly respawn = (): void => {
    const { spawn } = this;
    this.body.body.setTranslation(
      { x: spawn.x, y: spawn.y + PLAYER.height / 2, z: spawn.z },
      true,
    );
    this.velocity.x = 0;
    this.velocity.y = 0;
    this.velocity.z = 0;
    this.body.body.setLinvel(this.velocity, true);
    this.body.snap();
    this.position.copy(spawn);
    this.health.restore();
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
      }
    });
    this.scene.add(this.root);
  }

  private setEvents(): void {
    this.animation.events.on('finished', this.handleClipFinished);
    this.health.events.on('respawn', this.respawn);
  }

  private findHips(): THREE.Object3D {
    const hips = this.root.getObjectByName(Player.HIPS_BONE);
    if (!hips) throw new Error(`Inyo bone "${Player.HIPS_BONE}" is missing`);
    return hips;
  }

  private readonly handleClipFinished = (clip: PlayerClip): void => {
    if (clip === 'jumpInPlace' || clip === 'jumpMoving') this.isJumping = false;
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
