import * as THREE from 'three';
import type {
  BirdDive,
  BirdFlightConfig,
  BirdPose,
  BirdRoam,
  BirdState,
  BirdTarget,
  EaseTurnConfig,
  SpringTurnConfig,
} from '../../../Types/pets';
import { shortestAngle } from '../../Utils/angle';
import type FlightBounds from './FlightBounds';
import HopRoam from './HopRoam';
import PlayerMotion from './PlayerMotion';
import WaypointRoam from './WaypointRoam';

export default class BirdFlight {
  private static readonly SWAY = 0.6; // m
  private static readonly WEAVE = 0.4; // m
  private static readonly SWOOP = 0.3; // m
  private static readonly SETTLED = 0.05; // m from the target she stops steering
  private static readonly PITCH_FLOOR = 0.5; // m/s level speed the climb angle is measured against

  private readonly config: BirdFlightConfig;
  private readonly player: BirdTarget;
  private readonly bounds: FlightBounds;
  private readonly roam: BirdRoam;
  private readonly motion: PlayerMotion;
  private readonly target: THREE.Vector3;
  private readonly steer: THREE.Vector3;
  private readonly acceleration: THREE.Vector3;
  private readonly behind: THREE.Vector3;
  private clock: number; // s
  private bobPhase: number; // rad
  private heading: number; // rad the flight line points

  public readonly position: THREE.Vector3;
  public readonly velocity: THREE.Vector3;
  public readonly pose: BirdPose;
  public state: BirdState;
  public leash: number; // m
  public dive: BirdDive | null;

  public constructor(
    config: BirdFlightConfig,
    player: BirdTarget,
    bounds: FlightBounds,
  ) {
    this.config = config;
    this.player = player;
    this.bounds = bounds;
    this.roam =
      config.roam.kind === 'waypoint'
        ? new WaypointRoam(config.roam, bounds)
        : new HopRoam(config.roam, bounds);
    this.motion = new PlayerMotion();
    this.target = new THREE.Vector3();
    this.steer = new THREE.Vector3();
    this.acceleration = new THREE.Vector3();
    this.behind = new THREE.Vector3();
    this.position = new THREE.Vector3();
    this.velocity = new THREE.Vector3();
    this.pose = {
      position: new THREE.Vector3(),
      yaw: 0,
      roll: 0,
      pitch: 0,
      turnRate: 0,
    };
    this.clock = 0;
    this.bobPhase = 0;
    this.heading = 0;
    this.state = 'following';
    this.leash = config.leash;
    this.dive = null;
  }

  public get playerSpeed(): number {
    return this.motion.speed;
  }

  public get distanceToPlayer(): number {
    return this.position.distanceTo(this.player.position);
  }

  public placeBeside(): void {
    const player = this.player.position;
    const eye = this.bounds.eyePosition;
    const viewX = eye ? player.x - eye.x : 0;
    const viewZ = eye ? player.z - eye.z : 1;
    const length = Math.hypot(viewX, viewZ) || 1;
    const { followDistance, followHeight } = this.config;
    this.position.set(
      player.x - (viewZ / length) * followDistance,
      player.y + followHeight,
      player.z + (viewX / length) * followDistance,
    );
    this.velocity.set(0, 0, 0);
    this.motion.reset();
    this.pose.position.copy(this.position);
  }

  public update(delta: number): void {
    this.clock += delta;
    this.motion.update(this.player.position, delta);
    const distance = this.distanceToPlayer;
    this.updateState(distance);
    this.fly(delta, this.chooseSpeed(delta, distance));
  }

  private updateState(distance: number): void {
    if (this.dive) {
      this.state = 'diving';
      return;
    }
    if (distance > this.leash) {
      this.followTarget();
      this.position.copy(this.target);
      this.bounds.clamp(this.position, this.velocity);
    }
    const isSprinting =
      this.motion.speed > this.config.sprintAbove || this.player.isSprinting;
    const isMoving =
      this.player.isMoving || this.motion.speed > this.config.movingAbove;
    const isCarried = this.player.isCarried || this.player.isGliding;
    if (isCarried || this.player.isAiming || isMoving || isSprinting) {
      this.state =
        isSprinting || distance > this.config.catchUpDistance
          ? 'sprinting'
          : 'following';
      return;
    }
    if (this.state === 'exploring') return;
    if (distance > this.config.catchUpDistance) {
      this.state = 'sprinting';
      return;
    }
    this.state = 'exploring';
    this.roam.begin(this.player.position, this.velocity);
  }

  private chooseSpeed(delta: number, distance: number): number {
    const config = this.config;
    let speed: number;
    switch (this.state) {
      case 'sprinting':
        this.followTarget();
        speed = config.sprintSpeed;
        break;
      case 'following': {
        this.followTarget();
        const share = Math.min((distance - 1) / config.catchUpDistance, 1);
        speed = THREE.MathUtils.lerp(
          config.followSpeed * 0.5,
          config.catchUpSpeed,
          share,
        );
        break;
      }
      case 'exploring': {
        const roamSpeed = this.roam.update(
          delta,
          this.position,
          this.player.position,
          this.heading,
        );
        if (roamSpeed === null) {
          this.state = 'following';
          return this.chooseSpeed(delta, distance);
        }
        this.target.copy(this.roam.target);
        return roamSpeed;
      }
      case 'diving':
        if (!this.dive) return config.followSpeed;
        this.target.copy(this.dive.target);
        speed = this.dive.speed;
        break;
    }
    return Math.max(speed, this.motion.speed * config.chaseMargin);
  }

  private followTarget(): void {
    const config = this.config;
    const player = this.player.position;
    if (this.player.isAiming) {
      const facing = this.player.facing;
      const park = config.aimPark;
      this.target.set(
        player.x -
          Math.sin(facing) * park.distance +
          Math.cos(facing) * park.side,
        player.y + park.height,
        player.z -
          Math.cos(facing) * park.distance -
          Math.sin(facing) * park.side,
      );
      this.bounds.lift(this.target);
      return;
    }
    const facing = this.player.facing;
    const time = this.clock;
    const weave = Math.cos(time * config.sway.weave) * BirdFlight.WEAVE;
    this.behind.set(
      -Math.sin(facing) * config.followDistance +
        Math.sin(time * config.sway.sway) * BirdFlight.SWAY +
        weave +
        config.side,
      0,
      -Math.cos(facing) * config.followDistance + weave * 0.5,
    );
    this.target.set(
      player.x + this.behind.x,
      player.y +
        config.followHeight +
        Math.sin(time * config.sway.swoop) * BirdFlight.SWOOP,
      player.z + this.behind.z,
    );
    this.bounds.lift(this.target);
  }

  private fly(delta: number, speed: number): void {
    const config = this.config;
    const lastHeading = this.heading;
    this.steer.copy(this.target).sub(this.position);
    const distance = this.steer.length();
    const isSteering = distance > BirdFlight.SETTLED;
    if (isSteering) {
      const most = this.dive ? this.dive.acceleration : config.maxAcceleration;
      this.steer.multiplyScalar(speed / distance);
      this.acceleration
        .copy(this.steer)
        .sub(this.velocity)
        .multiplyScalar(this.dive ? this.dive.response : 1)
        .clampLength(0, most);
      this.velocity.addScaledVector(this.acceleration, delta);
    } else {
      this.acceleration.set(0, 0, 0);
      this.velocity.multiplyScalar(config.glideDecay ** (delta * 60));
    }
    this.position.addScaledVector(this.velocity, delta);
    this.bounds.clamp(this.position, this.velocity);

    const speedShare = Math.min(this.velocity.length() / config.followSpeed, 2);
    this.bobPhase += delta * config.bob.frequency * (0.5 + speedShare * 0.5);
    this.pose.position.copy(this.position);
    this.pose.position.y +=
      Math.sin(this.bobPhase) * config.bob.amplitude * speedShare;

    const turn = config.turn;
    const level = Math.hypot(this.velocity.x, this.velocity.z);
    const isHeading =
      turn.kind === 'spring'
        ? level > turn.headingAbove
        : this.velocity.lengthSq() > turn.headingAbove ** 2;
    if (isHeading) this.heading = Math.atan2(this.velocity.x, this.velocity.z);
    switch (turn.kind) {
      case 'spring':
        this.turnSpring(delta, turn, level);
        break;
      case 'ease':
        this.turnEase(delta, turn, isSteering, lastHeading);
        break;
    }
  }

  private turnSpring(
    delta: number,
    turn: SpringTurnConfig,
    level: number,
  ): void {
    const pose = this.pose;
    const offset = shortestAngle(pose.yaw, this.heading);
    const stiffness = turn.stiffness;
    const spin =
      offset * stiffness * stiffness -
      2 * turn.damping * stiffness * pose.turnRate;
    pose.turnRate = THREE.MathUtils.clamp(
      pose.turnRate + spin * delta,
      -turn.maxRate,
      turn.maxRate,
    );
    pose.yaw += pose.turnRate * delta;
    const bank = THREE.MathUtils.clamp(
      pose.turnRate * turn.bankPerRate,
      -turn.maxBank,
      turn.maxBank,
    );
    pose.roll = THREE.MathUtils.lerp(pose.roll, bank, delta * turn.bankEase);
    const climb = THREE.MathUtils.clamp(
      -Math.atan2(this.velocity.y, Math.max(level, BirdFlight.PITCH_FLOOR)) *
        turn.pitchShare,
      -turn.maxPitch,
      turn.maxPitch,
    );
    pose.pitch = THREE.MathUtils.lerp(
      pose.pitch,
      climb,
      delta * turn.pitchEase,
    );
  }

  private turnEase(
    delta: number,
    turn: EaseTurnConfig,
    isSteering: boolean,
    lastHeading: number,
  ): void {
    const pose = this.pose;
    let bank = 0;
    if (isSteering) {
      const sideways =
        this.acceleration.x * Math.cos(lastHeading) -
        this.acceleration.z * Math.sin(lastHeading);
      bank = THREE.MathUtils.clamp(
        sideways * turn.bankPerSideways,
        -turn.maxBank,
        turn.maxBank,
      );
    }
    pose.roll = THREE.MathUtils.lerp(pose.roll, bank, delta * turn.bankEase);
    const before = pose.yaw;
    pose.yaw +=
      shortestAngle(pose.yaw, this.heading) * Math.min(turn.rate * delta, 1);
    pose.turnRate = delta > 0 ? (pose.yaw - before) / delta : 0;
  }
}
