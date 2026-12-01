import type RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import { PHYSICS } from '../../../Config/physics';
import { PLAYER } from '../../../Config/player';
import type HeightField from '../../World/Terrain/HeightField';

interface Velocity {
  x: number;
  y: number;
  z: number;
}

export default class PlayerSlide {
  private static readonly MIN_GRADIENT = 1e-4;
  private static readonly DOWNHILL_INPUT = -0.3; // input · fall line
  private static readonly LATCHED_SLOPE_RELIEF = 6; // deg
  private static readonly GROUND_BAND_SCALE = 2;
  private static readonly LATCHED_GROUND_BAND_SCALE = 4;
  private static readonly STEEP_ENTRY_STEPS = 3;
  private static readonly STEER_SHARE = 0.5; // of walk speed
  private static readonly SLIP_SLIDE_SPEED = 1; // m/s
  private static readonly STOP_SPEED = 0.05; // m/s
  private static readonly DRIFT_SMOOTHING = 6; // per s
  private static readonly DRIFT_HOLD_SHARE = 0.5;
  private static readonly DRIFT_ENTER_SINK = -0.1; // m/s
  private static readonly DRIFT_HOLD_SINK = -0.05; // m/s

  private readonly heightField: HeightField;
  private readonly gradient: { x: number; z: number };
  private readonly lastIdlePosition: THREE.Vector3;
  private hasLastIdlePosition: boolean;
  private slideSpeed: number; // m/s along the surface
  private steepSteps: number;
  private driftSpeedAverage: number; // m/s
  private driftSinkAverage: number; // m/s
  private isDriftSlipping: boolean;

  public isLatched: boolean;
  public isSlipping: boolean;
  public isClimbing: boolean;
  public slideYaw: number; // rad

  public constructor(heightField: HeightField) {
    this.heightField = heightField;
    this.gradient = { x: 0, z: 0 };
    this.lastIdlePosition = new THREE.Vector3();
    this.hasLastIdlePosition = false;
    this.slideSpeed = 0;
    this.steepSteps = 0;
    this.driftSpeedAverage = 0;
    this.driftSinkAverage = 0;
    this.isDriftSlipping = false;
    this.isLatched = false;
    this.isSlipping = false;
    this.isClimbing = false;
    this.slideYaw = 0;
  }

  public release(): void {
    this.isLatched = false;
    this.isSlipping = false;
  }

  public beginStep(): void {
    this.isSlipping = false;
    this.isClimbing = false;
  }

  public slide(
    body: RAPIER.RigidBody,
    current: Velocity,
    isMoving: boolean,
    moveAngle: number,
    fixedDelta: number,
    velocity: Velocity,
  ): boolean {
    const position = body.translation();
    this.heightField.getGradient(
      position.x,
      position.z,
      PLAYER.radius,
      this.gradient,
    );
    const gradientX = this.gradient.x;
    const gradientZ = this.gradient.z;
    const gradientLength = Math.hypot(gradientX, gradientZ);
    const slopeAngle = THREE.MathUtils.radToDeg(
      Math.atan2(gradientLength, 2 * PLAYER.radius),
    );
    const feetY = position.y - PLAYER.height / 2;

    const latched = this.isLatched;
    const slopeLimit =
      PLAYER.maxWalkableSlope -
      (latched ? PlayerSlide.LATCHED_SLOPE_RELIEF : 0);
    const groundBand =
      PLAYER.maxStepHeight *
      (latched
        ? PlayerSlide.LATCHED_GROUND_BAND_SCALE
        : PlayerSlide.GROUND_BAND_SCALE);
    const nearGround =
      feetY - this.heightField.getHeight(position.x, position.z) < groundBand;
    const sloped = gradientLength > PlayerSlide.MIN_GRADIENT;

    let inputDownhill = true;
    if (isMoving && sloped) {
      inputDownhill =
        (Math.sin(moveAngle) * gradientX + Math.cos(moveAngle) * gradientZ) /
          gradientLength <
        PlayerSlide.DOWNHILL_INPUT;
    }
    const steepHere =
      nearGround && sloped && slopeAngle > slopeLimit && inputDownhill;

    if (steepHere && isMoving && !latched) this.steepSteps++;
    else if (!steepHere) this.steepSteps = 0;

    const sliding =
      (steepHere &&
        (latched ||
          !isMoving ||
          this.steepSteps >= PlayerSlide.STEEP_ENTRY_STEPS)) ||
      (latched && nearGround && sloped && slopeAngle > slopeLimit);
    if (!sliding) {
      this.isLatched = false;
      return false;
    }

    this.isSlipping = true;
    const downhillX = -gradientX / gradientLength;
    const downhillZ = -gradientZ / gradientLength;

    if (!latched) {
      const downhillSpeed = current.x * downhillX + current.z * downhillZ;
      this.slideSpeed = Math.max(this.slideSpeed, downhillSpeed, 0);
    }
    this.isLatched = true;

    const theta = THREE.MathUtils.degToRad(slopeAngle);
    const sinTheta = Math.sin(theta);
    const cosTheta = Math.cos(theta);
    const acceleration =
      Math.abs(PHYSICS.gravity) * (sinTheta - PLAYER.slideFriction * cosTheta);
    this.slideSpeed = THREE.MathUtils.clamp(
      this.slideSpeed + acceleration * fixedDelta,
      0,
      PLAYER.slideMaxSpeed,
    );

    velocity.x = downhillX * this.slideSpeed * cosTheta;
    velocity.y = Math.min(current.y, -this.slideSpeed * sinTheta);
    velocity.z = downhillZ * this.slideSpeed * cosTheta;

    if (isMoving) {
      const tangentX = -downhillZ;
      const tangentZ = downhillX;
      const across =
        Math.sin(moveAngle) * tangentX + Math.cos(moveAngle) * tangentZ;
      const steer = PLAYER.walkSpeed * PlayerSlide.STEER_SHARE;
      velocity.x += tangentX * across * steer;
      velocity.z += tangentZ * across * steer;
    }
    this.slideYaw = Math.atan2(downhillX, downhillZ);
    this.hasLastIdlePosition = false;
    return true;
  }

  public startWalking(): void {
    this.slideSpeed = 0;
    this.hasLastIdlePosition = false;
  }

  public blockClimb(
    body: RAPIER.RigidBody,
    directionX: number,
    directionZ: number,
    velocity: Velocity,
  ): boolean {
    const position = body.translation();
    const probe = PLAYER.radius;
    const probeX = position.x + directionX * probe;
    const probeZ = position.z + directionZ * probe;
    const rise =
      this.heightField.getHeight(probeX, probeZ) -
      this.heightField.getHeight(position.x, position.z);

    this.heightField.getGradient(position.x, position.z, probe, this.gradient);
    const gradientLength = Math.hypot(this.gradient.x, this.gradient.z);
    const slopeAngle = THREE.MathUtils.radToDeg(
      Math.atan2(gradientLength, 2 * probe),
    );

    this.isClimbing = rise > 0 && slopeAngle > PLAYER.climbMinSlope;

    const tooSteep = rise > 0 && slopeAngle > PLAYER.maxWalkableSlope;
    const rockWall =
      this.heightField.isRockSlope(probeX, probeZ) &&
      rise > PLAYER.maxStepHeight;
    if (!tooSteep && !rockWall) return false;

    let moveX = directionX;
    let moveZ = directionZ;
    if (gradientLength > PlayerSlide.MIN_GRADIENT) {
      const uphillX = this.gradient.x / gradientLength;
      const uphillZ = this.gradient.z / gradientLength;
      const into = moveX * uphillX + moveZ * uphillZ;
      if (into > 0) {
        moveX -= into * uphillX;
        moveZ -= into * uphillZ;
      }
    } else {
      moveX = 0;
      moveZ = 0;
    }
    velocity.x = moveX * PLAYER.walkSpeed;
    velocity.z = moveZ * PLAYER.walkSpeed;
    return true;
  }

  public coast(
    body: RAPIER.RigidBody,
    current: Velocity,
    fixedDelta: number,
    velocity: Velocity,
  ): void {
    const decay = Math.max(0, 1 - PLAYER.stopRate * fixedDelta);
    this.slideSpeed *= decay;
    velocity.x = current.x * decay;
    velocity.z = current.z * decay;
    if (Math.hypot(velocity.x, velocity.z) < PlayerSlide.STOP_SPEED) {
      velocity.x = 0;
      velocity.z = 0;
      this.slideSpeed = 0;
    }
    if (this.slideSpeed > PlayerSlide.SLIP_SLIDE_SPEED) this.isSlipping = true;

    const position = body.translation();
    if (this.hasLastIdlePosition) {
      this.updateDrift(position, fixedDelta);
    } else {
      this.hasLastIdlePosition = true;
      this.driftSpeedAverage = 0;
      this.driftSinkAverage = 0;
    }
    this.lastIdlePosition.set(position.x, position.y, position.z);
  }

  private updateDrift(
    position: { x: number; y: number; z: number },
    fixedDelta: number,
  ): void {
    const last = this.lastIdlePosition;
    const driftSpeed =
      Math.hypot(position.x - last.x, position.z - last.z) / fixedDelta;
    const sinkSpeed = (position.y - last.y) / fixedDelta;
    const smoothing = 1 - Math.exp(-fixedDelta * PlayerSlide.DRIFT_SMOOTHING);
    this.driftSpeedAverage += (driftSpeed - this.driftSpeedAverage) * smoothing;
    this.driftSinkAverage += (sinkSpeed - this.driftSinkAverage) * smoothing;

    const enter = PLAYER.idleDriftSlipSpeed;
    const hold = this.isDriftSlipping
      ? enter * PlayerSlide.DRIFT_HOLD_SHARE
      : enter;
    const sinking =
      this.driftSinkAverage <
      (this.isDriftSlipping
        ? PlayerSlide.DRIFT_HOLD_SINK
        : PlayerSlide.DRIFT_ENTER_SINK);
    this.isDriftSlipping = this.driftSpeedAverage > hold && sinking;
    if (this.isDriftSlipping) this.isSlipping = true;
  }
}
