import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import { BOAT } from '../../../Config/boat';
import { PHYSICS } from '../../../Config/physics';
import { PLAYER } from '../../../Config/player';
import { WATER } from '../../../Config/water';
import type {
  BoatCourse,
  BoatEvents,
  BoatParams,
  BoatRide,
  BoatSetup,
  LeverNotch,
} from '../../../Types/boat';
import type { RayHit } from '../../../Types/physics';
import type { BoatSave } from '../../../Types/save';
import EventEmitter from '../../Core/EventEmitter';
import type Input from '../../Core/Input';
import type InterpolatedBody from '../../Core/Physics/InterpolatedBody';
import Physics from '../../Core/Physics/Physics';
import type Player from '../../Entities/Player/Player';
import PlayerSwim from '../../Entities/Player/PlayerSwim';
import { stepToward } from '../../Utils/smoothing';
import type HeightField from '../../World/Terrain/HeightField';
import BoatHull from './BoatHull';
import BoatLever from './BoatLever';
import BoatWake from './BoatWake';
import BoatWheels from './BoatWheels';

export default class Boat {
  private static readonly SEAT_MARKER = 'SittingPosition';
  private static readonly LEVER = 'LeverHandle';
  private static readonly GROUND_RAY_REACH = 10;
  private static readonly FULL_GRIP_SPEED = 2; // slower than this the boat turns less
  private static readonly FULL_TILT_SPEED = 3; // from here a turn tilts it fully
  private static readonly BACKING = -0.2; // below this steering is the other way round
  private static readonly SCRAPE_SPEED = 1; // speed it keeps beyond what it makes while sliding along a shore
  private static readonly FLOAT_OFF_SPEED = 1.2; // how fast the water lifts it off a shallow place

  private readonly scene: THREE.Scene;
  private readonly physics: Physics;
  private readonly input: Input;
  private readonly player: Player;
  private readonly heightField: HeightField;
  private readonly regionAt: BoatSetup['regionAt'];
  private readonly isBorderOpen: BoatSetup['isBorderOpen'];
  private readonly isUnderArch: BoatSetup['isUnderArch'];
  private readonly seatAnchor: THREE.Object3D;
  private readonly lever: BoatLever;
  private readonly wheels: BoatWheels;
  private readonly planks: BoatHull;
  private readonly foam: BoatSetup['foam'];
  private readonly body: InterpolatedBody;
  private readonly wake: BoatWake | null;
  private readonly groundHit: RayHit;
  private readonly forward: THREE.Vector3;
  private readonly move: THREE.Vector3; // this frame, x and z only
  private readonly probe: THREE.Vector3;
  private readonly bow: THREE.Vector3;
  private readonly stern: THREE.Vector3;
  private readonly touching: readonly THREE.Vector3[]; // the ends, the middle and both wheels, where it meets the ground first
  private readonly offshore: THREE.Vector3; // unit, away from the shallow side
  private readonly centre: THREE.Vector3;
  private readonly disembark: THREE.Vector3;
  private bobTime: number;
  private steer: number; // -1 to 1, eased
  private isAground: boolean;
  private hold: number; // 1 while the shore holds it, eased
  private pendingBoard: boolean; // Inyo was aboard when the page closed

  public readonly events: EventEmitter<BoatEvents>;
  public readonly params: BoatParams;
  public readonly group: THREE.Object3D;
  public readonly hull: THREE.Object3D;
  public isRiding: boolean;
  public course: BoatCourse | null; // set while the arrival scene moves the boat
  public speed: number;

  public constructor(setup: BoatSetup) {
    this.scene = setup.scene;
    this.physics = setup.physics;
    this.input = setup.input;
    this.player = setup.player;
    this.heightField = setup.heightField;
    this.regionAt = setup.regionAt;
    this.isBorderOpen = setup.isBorderOpen;
    this.isUnderArch = setup.isUnderArch;
    this.events = new EventEmitter();
    this.params = Boat.defaultParams();
    this.group = new THREE.Object3D();
    this.group.rotation.order = 'YXZ';
    this.hull = setup.boat.scene;
    this.hull.rotation.y = BOAT.modelYawOffset;
    this.group.add(this.hull);
    this.seatAnchor = this.part(Boat.SEAT_MARKER);
    this.lever = new BoatLever(this.part(Boat.LEVER));
    this.wheels = new BoatWheels(this.group);
    this.planks = new BoatHull(this.group, setup.waterline);
    this.foam = setup.foam;
    this.foam?.setWall(this.planks);
    this.groundHit = Physics.createRayHit();
    this.forward = new THREE.Vector3();
    this.move = new THREE.Vector3();
    this.probe = new THREE.Vector3();
    this.bow = new THREE.Vector3();
    this.stern = new THREE.Vector3();
    this.touching = [
      this.bow,
      this.stern,
      this.group.position,
      ...this.wheels.all.map(({ place }) => place),
    ];
    this.offshore = new THREE.Vector3();
    this.centre = new THREE.Vector3();
    this.disembark = new THREE.Vector3();
    this.bobTime = 0;
    this.steer = 0;
    this.isAground = false;
    this.hold = 0;
    this.pendingBoard = false;
    this.isRiding = false;
    this.course = null;
    this.speed = 0;

    this.setPlacement(setup.save, setup.isRegionUnlocked);
    this.scene.add(this.group);
    this.body = this.createBody();
    this.wake = setup.foam ? new BoatWake(setup.foam, this.wheels.all) : null;
  }

  public get isPlayerNear(): boolean {
    return (
      this.group.position.distanceTo(this.player.position) <=
      BOAT.interactRadius
    );
  }

  public get snapshot(): BoatSave {
    return {
      x: this.group.position.x,
      z: this.group.position.z,
      yaw: this.group.rotation.y,
      inBoat: this.isRiding,
      spawn: Boat.spawnKey(),
    };
  }

  public interact(): void {
    if (this.isRiding) this.exit();
    else if (this.isPlayerNear) this.enter();
  }

  public embark(): void {
    this.isRiding = true;
    this.speed = 0;
    if (this.course) this.follow(this.course);
    this.player.enterBoat(this.group.rotation.y);
    this.seatPlayer(0);
  }

  public takeLever(): void {
    this.lever.take();
  }

  public moor(feet: THREE.Vector3): void {
    const isAboard = this.isRiding;
    this.course = null;
    this.isRiding = false;
    this.speed = 0;
    this.lever.release();
    this.placeAtHome();
    if (isAboard) this.player.leaveBoat(feet);
  }

  public lightEyes(night: number): void {
    this.planks.eyes.update(night);
  }

  public resetParams(): void {
    Object.assign(this.params, Boat.defaultParams());
  }

  public disembarkPosition(): THREE.Vector3 {
    const yaw = this.group.rotation.y;
    const { x, z } = this.group.position;
    const out = this.disembark.set(
      x + Math.cos(yaw) * BOAT.exitSideOffset,
      0,
      z - Math.sin(yaw) * BOAT.exitSideOffset,
    );
    const bed = this.heightField.getHeight(out.x, out.z);
    const isDeep = WATER.level - bed >= PLAYER.swim.minDepth;
    out.y = isDeep ? PlayerSwim.restFeetY() : bed;
    return out;
  }

  public update(delta: number): void {
    if (this.pendingBoard) {
      this.pendingBoard = false;
      this.enter();
    }

    const push = this.workLever(delta);
    let spin = 0;
    if (this.course) this.follow(this.course);
    else spin = this.drive(delta, push);
    this.float(delta);
    this.wheels.update(delta, this.speed, push, spin);
    this.syncBody();
    if (this.isRiding) this.seatPlayer(delta);
    this.wheels.place();
    this.wake?.update(delta, this.group, this.speed);
  }

  public destroy(): void {
    if (this.isRiding) this.exit();
    this.physics.removeBody(this.body);
    this.wake?.destroy();
    this.foam?.setWall(null);
    this.planks.destroy();
    this.group.removeFromParent();
    this.events.destroy();
  }

  private enter(): void {
    if (this.isRiding) return;

    this.events.emit('boarded');
    this.embark();
  }

  private exit(): void {
    if (!this.isRiding) return;

    this.isRiding = false;
    this.speed = 0;

    this.lever.release();
    this.player.leaveBoat(this.disembarkPosition());
  }

  private follow({ x, z, yaw, speed }: BoatCourse): void {
    this.group.position.x = x;
    this.group.position.z = z;
    this.group.rotation.y = yaw;
    this.speed = speed;
  }

  private get wantedNotch(): LeverNotch {
    const { input, course } = this;
    if (course) return course.isDriving ? 1 : 0;
    if (!this.canDrive) return 0;
    const isAhead = input.isHeld('forward');
    if (isAhead === input.isHeld('backward')) return 0;
    return isAhead ? 1 : -1;
  }

  private get canDrive(): boolean {
    const { player } = this;
    return this.isRiding && player.isAtLever && !player.isControlLocked;
  }

  private workLever(delta: number): number {
    const { lever, player } = this;
    const { notch } = lever;
    const isHandFree = this.isRiding && player.isAtLever;
    const push = lever.update(this.wantedNotch, delta, isHandFree);
    if (lever.notch !== notch) this.events.emit('leverMoved');
    return push;
  }

  private drive(delta: number, push: number): number {
    const { params, input, group } = this;
    const { reverseSpeedFactor, coasting, turnEase } = BOAT;
    const wantedSteer = this.canDrive
      ? Number(input.isHeld('left')) - Number(input.isHeld('right'))
      : 0;
    this.steer += (wantedSteer - this.steer) * Math.min(1, delta * turnEase);

    const top = params.maxSpeed * (push < 0 ? reverseSpeedFactor : 1);
    const rate = params.acceleration * (push === 0 ? coasting : 1);
    this.speed = stepToward(this.speed, top * push, rate * delta);
    this.isAground = false;
    const isWorking = push !== 0 || wantedSteer !== 0;
    if (this.speed !== 0 || isWorking) this.advance(delta, isWorking);
    this.hold +=
      (Number(this.isAground) - this.hold) * Math.min(1, delta * turnEase);

    const share = Math.min(
      1,
      Math.abs(this.speed) / Boat.FULL_GRIP_SPEED + this.hold,
    );
    const isBacking = push < 0 || (push === 0 && this.speed < Boat.BACKING);
    const way = isBacking ? -1 : 1;
    const spin = this.steer * params.turnRate * (0.25 + 0.75 * share) * way;
    group.rotation.y += spin * delta;
    return spin;
  }

  private float(delta: number): void {
    const { floatOffset, bobFrequency, bobAmplitude, lean } = BOAT;
    const { position, rotation } = this.group;
    this.bobTime += delta;
    const bob = Math.sin(this.bobTime * bobFrequency) * bobAmplitude;
    const tilt = THREE.MathUtils.clamp(
      this.speed / Boat.FULL_TILT_SPEED,
      -1,
      1,
    );
    position.y = WATER.level + floatOffset + bob;
    rotation.x = -Math.min(lean.most, this.speed * lean.perSpeed);
    rotation.z =
      Math.sin(this.bobTime * lean.swayRate) * lean.sway -
      this.steer * lean.inTurn * tilt;
  }

  private advance(delta: number, isWorking: boolean): void {
    const { move, forward } = this;
    const { x, z } = this.group.position;
    const yaw = this.group.rotation.y;
    forward.set(Math.sin(yaw), 0, Math.cos(yaw));
    const half = BOAT.collider.half[2];
    this.bow.copy(this.group.position).addScaledVector(forward, half);
    this.stern.copy(this.group.position).addScaledVector(forward, -half);

    move.set(0, 0, 0);
    const lack = this.lackOfWater(move);
    move.copy(forward).multiplyScalar(this.speed * delta);
    if (this.lackOfWater(move) > lack) this.slide(lack, delta);
    if (lack > 0) {
      this.isAground = true;
      if (isWorking) this.floatOff(lack, delta);
    }

    const end = this.probe
      .copy(this.speed < 0 ? this.stern : this.bow)
      .add(move);
    const from = this.regionAt(x, z);
    const to = this.regionAt(end.x, end.z);
    if (from !== to && !this.isBorderOpen(from, to)) {
      this.speed = 0;
      return;
    }
    this.group.position.x += move.x;
    this.group.position.z += move.z;
  }

  private slide(lack: number, delta: number): void {
    const { move, offshore, forward } = this;
    this.isAground = true;
    move.addScaledVector(offshore, -Math.min(0, move.dot(offshore)));
    if (this.lackOfWater(move) > lack) {
      move.set(0, 0, 0);
      this.speed = 0;
      return;
    }
    const made = Math.abs(move.dot(forward)) / delta + Boat.SCRAPE_SPEED;
    this.speed = THREE.MathUtils.clamp(this.speed, -made, made);
  }

  private floatOff(lack: number, delta: number): void {
    const { move, probe } = this;
    probe.copy(move);
    this.lackOfWater(move);
    const share = Math.min(1, lack / BOAT.minWaterDepth);
    const step = Boat.FLOAT_OFF_SPEED * Math.max(0.25, share) * delta;
    move.addScaledVector(this.offshore, step);
    if (this.lackOfWater(move) >= lack) move.copy(probe);
  }

  private lackOfWater(move: THREE.Vector3): number {
    const { offshore, touching } = this;
    const { x, z } = this.group.position;
    let total = 0;
    offshore.set(0, 0, 0);
    for (const point of touching) {
      const depth = this.depthAt(this.centre.copy(point).add(move));
      const lack = Math.max(0, BOAT.minWaterDepth - depth);
      const aside = Math.hypot(point.x - x, point.z - z) || 1;
      total += lack;
      offshore.x -= ((point.x - x) / aside) * lack;
      offshore.z -= ((point.z - z) / aside) * lack;
    }
    offshore.normalize();
    return total;
  }

  private depthAt(point: THREE.Vector3): number {
    if (this.isUnderArch(point.x, point.z))
      return WATER.level - this.heightField.getHeight(point.x, point.z);
    const { hit, point: bed } = this.physics.castGround(
      point,
      Boat.GROUND_RAY_REACH,
      this.groundHit,
    );
    return hit ? WATER.level - bed.y : Infinity;
  }

  private seatPlayer(delta: number): void {
    this.player.restStamina(delta);
    this.player.rideBoat(this.ride, delta);
  }

  private get ride(): BoatRide {
    const { group, lever, speed, steer } = this;
    return { group, seat: this.seatAnchor, lever, speed, steer };
  }

  private bodyCentre(): THREE.Vector3 {
    return this.centre
      .set(0, BOAT.collider.centreY, 0)
      .applyQuaternion(this.group.quaternion)
      .add(this.group.position);
  }

  private syncBody(): void {
    this.body.body.setNextKinematicTranslation(this.bodyCentre());
    this.body.body.setNextKinematicRotation(this.group.quaternion);
  }

  private setPlacement(
    save: BoatSave | null,
    isRegionUnlocked: BoatSetup['isRegionUnlocked'],
  ): void {
    const isCurrentSpawn = save !== null && Boat.isKnownSpawn(save.spawn);
    const isReachable =
      save !== null && isRegionUnlocked(this.regionAt(save.x, save.z));
    const saved = isCurrentSpawn && isReachable ? save : null;
    this.group.scale.setScalar(BOAT.scale);
    this.placeAtHome();
    if (!saved) return;
    this.group.position.x = saved.x;
    this.group.position.z = saved.z;
    if (Number.isFinite(saved.yaw)) this.group.rotation.y = saved.yaw;
    this.wheels.place();
    const isAground = this.wheels.all.some(
      ({ place: { x, z } }) =>
        WATER.level - this.heightField.getHeight(x, z) < BOAT.draft,
    );
    if (isAground) this.placeAtHome();
    else this.pendingBoard = saved.inBoat;
  }

  private placeAtHome(): void {
    const [x, z] = BOAT.position;
    this.group.position.set(x, WATER.level + BOAT.floatOffset, z);
    this.group.rotation.set(0, BOAT.startYaw, 0);
  }

  private part(name: string): THREE.Object3D {
    const part = this.hull.getObjectByName(name);
    if (!part) throw new Error(`The boat has no part "${name}"`);
    return part;
  }

  private createBody(): InterpolatedBody {
    const centre = this.bodyCentre();
    const body = this.physics.addBody(
      RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(
        centre.x,
        centre.y,
        centre.z,
      ),
    );
    if (!body || !this.physics.world) {
      throw new Error('The boat needs a loaded physics world');
    }
    this.physics.world.createCollider(
      RAPIER.ColliderDesc.cuboid(...BOAT.collider.half)
        .setFriction(BOAT.collider.friction)
        .setCollisionGroups(PHYSICS.groups.noArrows),
      body.body,
    );
    return body;
  }

  private static spawnKey(): string {
    return BOAT.position.join(',');
  }

  private static isKnownSpawn(spawn: string): boolean {
    const former: readonly string[] = BOAT.formerSpawns;
    return spawn === Boat.spawnKey() || former.includes(spawn);
  }

  private static defaultParams(): BoatParams {
    return {
      acceleration: BOAT.acceleration,
      maxSpeed: BOAT.maxSpeed,
      turnRate: BOAT.turnRate,
    };
  }
}
