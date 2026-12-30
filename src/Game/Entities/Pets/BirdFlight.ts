import * as THREE from 'three';
import { FIGHT_VIEW } from '../../../Config/fightView';
import type {
  BirdDive,
  BirdFlightConfig,
  BirdPose,
  BirdRoam,
  BirdState,
  BirdTarget,
  BirdTurnConfig,
} from '../../../Types/pets';
import type FightView from '../../Systems/FightView/FightView';
import { shortestAngle } from '../../Utils/angle';
import type FlightBounds from './FlightBounds';
import HopRoam from './HopRoam';
import InyoSpace from './InyoSpace';
import PlayerMotion from './PlayerMotion';
import WaypointRoam from './WaypointRoam';

export default class BirdFlight {
  private static readonly SWAY = 0.6;
  private static readonly WEAVE = 0.4;
  private static readonly SWOOP = 0.3;
  private static readonly CROSSING = 0.3; // how often the bird changes sides
  private static readonly SIDE_HOLD = 3; // higher stays longer on a side and crosses quicker
  private static readonly DRIFT = 0.9; // distance it wanders forward and back
  private static readonly DRIFT_RATE = 0.43;
  private static readonly SETTLED = 0.05;
  private static readonly RESPONSE = 5; // per s, how promptly a bird matches the speed it wants beside Inyo
  private static readonly CLOSING = 2.2; // closing speed per metre left
  private static readonly LOST = 80; // from Inyo, too far to fly back even in view
  private static readonly GLIDE_BOB = 0.12; // share of the bob left while the wings are still
  private static readonly BOB_EASE = 3;
  private static readonly PITCH_FLOOR = 1.2;
  private static readonly DIVE_QUICKNESS = 2.4;

  private readonly config: BirdFlightConfig;
  private readonly player: BirdTarget;
  private readonly bounds: FlightBounds;
  private readonly fightView: FightView;
  private readonly roam: BirdRoam;
  private readonly motion: PlayerMotion;
  private readonly inyoSpace: InyoSpace;
  private readonly target: THREE.Vector3;
  private readonly steer: THREE.Vector3;
  private readonly acceleration: THREE.Vector3;
  private readonly behind: THREE.Vector3;
  private readonly from: THREE.Vector3; // where it was before this frame's step
  private clock: number;
  private bobPhase: number;
  private bobShare: number;
  private heading: number;
  private isBehind: boolean;
  private isSinking: boolean;

  public readonly position: THREE.Vector3;
  public readonly velocity: THREE.Vector3;
  public readonly pose: BirdPose;
  public state: BirdState;
  public leash: number;
  public dive: BirdDive | null;
  public isGuarding: boolean; // takes part in the fight, so it stays near her

  public constructor(
    config: BirdFlightConfig,
    player: BirdTarget,
    bounds: FlightBounds,
    fightView: FightView,
  ) {
    this.config = config;
    this.player = player;
    this.bounds = bounds;
    this.fightView = fightView;
    this.roam =
      config.roam.kind === 'waypoint'
        ? new WaypointRoam(config.roam, bounds)
        : new HopRoam(config.roam, bounds);
    this.motion = new PlayerMotion();
    this.inyoSpace = new InyoSpace(player);
    this.target = new THREE.Vector3();
    this.steer = new THREE.Vector3();
    this.acceleration = new THREE.Vector3();
    this.behind = new THREE.Vector3();
    this.from = new THREE.Vector3();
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
    this.bobShare = 1;
    this.heading = 0;
    this.isBehind = false;
    this.isSinking = false;
    this.state = 'following';
    this.leash = config.leash;
    this.dive = null;
    this.isGuarding = false;
  }

  public get isGliding(): boolean {
    return (
      this.isWithInyo &&
      (this.player.isGliding || this.isBehind || this.isSinking)
    );
  }

  public get playerSpeed(): number {
    return this.motion.speed;
  }

  public get distanceToPlayer(): number {
    return this.position.distanceTo(this.player.position);
  }

  private get isWithInyo(): boolean {
    return this.state === 'following' || this.state === 'sprinting';
  }

  private get isKeptOut(): boolean {
    const { isAiming, isCarried, isGliding } = this.player;
    return (
      this.fightView.isOn &&
      !this.isGuarding &&
      !isAiming &&
      !isCarried &&
      !isGliding
    );
  }

  private get response(): number {
    if (this.dive) return this.dive.response;
    return this.isWithInyo ? BirdFlight.RESPONSE : 1;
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
    this.bounds.reach(player, this.position);
    this.velocity.set(0, 0, 0);
    this.motion.reset();
    this.pose.position.copy(this.position);
  }

  public update(delta: number): void {
    this.clock += delta;
    this.motion.update(this.player.position, delta);
    const distance = this.distanceToPlayer;
    const { from, until } = this.config.glideBehind;
    this.isBehind =
      !this.isKeptOut && distance > (this.isBehind ? until : from);
    this.updateState(distance);
    this.fly(delta, this.chooseSpeed(delta, distance));
  }

  private updateState(distance: number): void {
    if (this.dive) {
      this.state = 'diving';
      return;
    }
    if (distance > this.leash) this.rejoin(distance);
    if (this.isKeptOut) {
      this.fightView.perch(this.position, this.target);
      const left = this.position.distanceTo(this.target);
      this.state = left > FIGHT_VIEW.bird.near ? 'sprinting' : 'following';
      return;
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
    if (this.isSinking) {
      this.state = 'following';
      return;
    }
    if (distance > this.config.catchUpDistance) {
      this.state = 'sprinting';
      return;
    }
    this.state = 'exploring';
    this.roam.begin(this.player.position, this.velocity);
  }

  private rejoin(distance: number): void {
    const player = this.player.position;
    const isLost = distance > BirdFlight.LOST;
    if (!isLost && this.bounds.isSeen(this.position, player)) return;
    if (!this.bounds.eyePosition) {
      this.placeBeside();
      return;
    }
    this.bounds.enterFromSide(this.position, player);
    this.bounds.reach(player, this.position);
    this.velocity.copy(this.motion.velocity);
    this.velocity.y = Math.max(this.velocity.y, -this.config.sink.speed);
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
        this.keepInView();
        this.bounds.lift(this.target);
        return roamSpeed;
      }
      case 'diving':
        if (!this.dive) return config.followSpeed;
        this.target.copy(this.dive.target);
        speed = this.dive.speed;
        break;
    }
    const wanted = Math.max(speed, this.motion.speed * config.chaseMargin);
    return this.isKeptOut && !this.dive ? this.calmed(wanted) : wanted;
  }

  private calmed(speed: number): number {
    const { speed: calm, near } = FIGHT_VIEW.bird;
    const left = this.position.distanceTo(this.target);
    return Math.min(speed, calm + this.playerSpeed + Math.max(0, left - near));
  }

  private followTarget(): void {
    const config = this.config;
    const player = this.player.position;
    if (this.isKeptOut) {
      this.fightView.perch(this.position, this.target);
      this.bounds.lift(this.target);
      return;
    }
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
    const across =
      Math.sin(time * config.sway.sway) * BirdFlight.SWAY +
      weave +
      Math.tanh(Math.cos(time * BirdFlight.CROSSING) * BirdFlight.SIDE_HOLD) *
        config.side;
    const back = config.followDistance - weave * 0.5;
    this.behind.set(
      Math.cos(facing) * across - Math.sin(facing) * back,
      0,
      -Math.sin(facing) * across - Math.cos(facing) * back,
    );
    this.target.set(
      player.x + this.behind.x,
      player.y +
        config.followHeight +
        Math.sin(time * config.sway.swoop) * BirdFlight.SWOOP,
      player.z + this.behind.z,
    );
    this.keepInView();
    const drift =
      (0.5 + 0.5 * Math.sin(time * BirdFlight.DRIFT_RATE)) * BirdFlight.DRIFT;
    this.target.x += Math.sin(facing) * drift;
    this.target.z += Math.cos(facing) * drift;
    this.bounds.lift(this.target);
  }

  private keepInView(): void {
    if (!this.player.isIndoors)
      this.bounds.keepInView(this.target, this.player.position);
  }

  private closingSpeed(speed: number, distance: number): number {
    if (!this.isWithInyo) return speed;
    return Math.min(speed, distance * BirdFlight.CLOSING);
  }

  private sinkGently(): void {
    const sink = this.config.sink;
    const height = this.position.y - this.target.y;
    this.isSinking =
      this.isWithInyo && height > (this.isSinking ? sink.until : sink.from);
    if (!this.isWithInyo) return;
    this.steer.y = Math.max(this.steer.y, -sink.speed);
    const { x, z } = this.motion.velocity;
    if (!this.isSinking || Math.hypot(x, z) > sink.circleSpeed / 2) return;
    this.circleDown();
  }

  private circleDown(): void {
    const { circleSpeed, circleRadius } = this.config.sink;
    const player = this.player.position;
    const outX = this.position.x - player.x;
    const outZ = this.position.z - player.z;
    const reach = Math.hypot(outX, outZ) || 1;
    const side = this.velocity.x * outZ - this.velocity.z * outX >= 0 ? 1 : -1;
    const inward = THREE.MathUtils.clamp(reach / circleRadius - 1, -1, 1);
    const along = Math.sqrt(1 - inward * inward) * side;
    this.steer.x = ((outZ * along - outX * inward) / reach) * circleSpeed;
    this.steer.z = ((-outX * along - outZ * inward) / reach) * circleSpeed;
  }

  private fly(delta: number, speed: number): void {
    const config = this.config;
    this.steer.copy(this.target);
    if (!this.dive) {
      this.inyoSpace.leave(this.steer);
      this.inyoSpace.goAround(this.position, this.steer);
    }
    this.bounds.goAround(this.position, this.steer);
    if (!this.dive) this.bounds.reach(this.player.position, this.steer);
    this.bounds.walls?.goAround(this.position, this.steer);
    this.steer.sub(this.position);
    const distance = this.steer.length();
    if (distance > BirdFlight.SETTLED) {
      const most = this.dive ? this.dive.acceleration : config.maxAcceleration;
      this.steer.multiplyScalar(this.closingSpeed(speed, distance) / distance);
      if (this.isWithInyo) this.steer.add(this.motion.velocity);
      this.sinkGently();
      this.acceleration
        .copy(this.steer)
        .sub(this.velocity)
        .multiplyScalar(this.response)
        .clampLength(0, most);
      this.velocity.addScaledVector(this.acceleration, delta);
    } else {
      this.acceleration.set(0, 0, 0);
      this.velocity.multiplyScalar(config.glideDecay ** (delta * 60));
    }
    this.from.copy(this.position);
    this.position.addScaledVector(this.velocity, delta);
    if (!this.dive)
      this.inyoSpace.keepOut(
        this.position,
        this.velocity,
        this.motion.velocity,
        delta,
      );
    this.bounds.clamp(this.position, this.velocity, delta);
    this.bounds.walls?.slide(this.from, this.position, this.velocity);

    const speedShare = Math.min(this.velocity.length() / config.followSpeed, 2);
    this.bobPhase += delta * config.bob.frequency * (0.5 + speedShare * 0.5);
    const bobShare = this.isGliding ? BirdFlight.GLIDE_BOB : 1;
    this.bobShare +=
      (bobShare - this.bobShare) * Math.min(delta * BirdFlight.BOB_EASE, 1);
    this.pose.position.copy(this.position);
    this.pose.position.y +=
      Math.sin(this.bobPhase) *
      config.bob.amplitude *
      speedShare *
      this.bobShare;

    const turn = config.turn;
    const level = Math.hypot(this.velocity.x, this.velocity.z);
    if (level > turn.headingAbove)
      this.heading = Math.atan2(this.velocity.x, this.velocity.z);
    this.turn(delta, turn, level);
  }

  private turn(delta: number, turn: BirdTurnConfig, level: number): void {
    const pose = this.pose;
    const offset = shortestAngle(pose.yaw, this.heading);
    const quickness = this.dive ? BirdFlight.DIVE_QUICKNESS : 1;
    const stiffness = turn.stiffness * quickness;
    const maxRate = turn.maxRate * quickness;
    const spin =
      offset * stiffness * stiffness -
      2 * turn.damping * stiffness * pose.turnRate;
    pose.turnRate = THREE.MathUtils.clamp(
      pose.turnRate + spin * delta,
      -maxRate,
      maxRate,
    );
    pose.yaw += pose.turnRate * delta;
    const bank = THREE.MathUtils.clamp(
      -pose.turnRate * (turn.bankPerRate + level * turn.bankPerSpeed),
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
}
