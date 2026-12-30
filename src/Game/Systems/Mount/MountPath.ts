import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import { PLAYER } from '../../../Config/player';
import { WATER } from '../../../Config/water';
import type {
  MountConfig,
  MountKeepOut,
  MountPathSetup,
} from '../../../Types/mount';
import type { PetSurface } from '../../../Types/pets';
import type { RayHit } from '../../../Types/physics';
import Physics from '../../Core/Physics/Physics';
import type Player from '../../Entities/Player/Player';
import PlayerSwim from '../../Entities/Player/PlayerSwim';
import type HeightField from '../../World/Terrain/HeightField';

export default class MountPath {
  private static readonly OBJECT_LIFT = 0.04; // over the terrain a ray hit must be to count as an object
  private static readonly STAIR_LOOK = 0.4; // past a hit the floor on top of the stairs is read
  private static readonly LEVEL_DIRECTIONS = 16;
  private static readonly LEVEL_SHARE = 0.75; // of the standing limit a level spot may use
  private static readonly LEVEL_STEP = 0.5;
  private static readonly BANK_STEP = 0.4;
  private static readonly GROUND_REACH = 3;
  private static readonly SWEEP_INSET = 0.04; // how much slimmer the swept body is, so sliding along a rock is not a hit
  private static readonly PUSHES = 5;
  private static readonly PUSH_SLACK = 0.01;

  private readonly config: MountConfig;
  private readonly physics: Physics;
  private readonly heightField: HeightField;
  private readonly petGround: PetSurface;
  private readonly player: Player;
  private readonly keepOuts: readonly MountKeepOut[];
  private readonly hit: RayHit;
  private readonly probe: THREE.Vector3;
  private readonly direction: THREE.Vector3;
  private readonly gradient: { x: number; z: number };
  private readonly body: RAPIER.Cuboid; // his trunk and legs above what he steps over
  private readonly sweptBody: RAPIER.Cuboid;
  private readonly bodyCentre: THREE.Vector3;
  private readonly bodyTurn: THREE.Quaternion;
  private readonly bodyAngles: THREE.Euler;
  private readonly push: THREE.Vector3;

  public constructor(setup: MountPathSetup) {
    this.config = setup.config;
    this.physics = setup.physics;
    this.heightField = setup.heightField;
    this.petGround = setup.petGround;
    this.player = setup.player;
    this.keepOuts = setup.keepOuts;
    this.hit = Physics.createRayHit();
    this.probe = new THREE.Vector3();
    this.direction = new THREE.Vector3();
    this.gradient = { x: 0, z: 0 };
    const { body, path } = this.config;
    const halfHeight = (body.centre + body.height / 2 - path.stepUp) / 2;
    const halfLength = (path.nose + body.length / 2) / 2;
    const { SWEEP_INSET } = MountPath;
    this.body = new RAPIER.Cuboid(body.width / 2, halfHeight, halfLength);
    this.sweptBody = new RAPIER.Cuboid(
      body.width / 2 - SWEEP_INSET,
      halfHeight - SWEEP_INSET,
      halfLength,
    );
    this.bodyCentre = new THREE.Vector3();
    this.bodyTurn = new THREE.Quaternion();
    this.bodyAngles = new THREE.Euler(0, 0, 0, 'YXZ');
    this.push = new THREE.Vector3();
  }

  public ground(x: number, z: number, feetY: number): number {
    const terrain = this.heightField.getHeight(x, z);
    const floor = this.petGround.getHeight(x, z);
    const isOnFloor = floor > terrain + MountPath.OBJECT_LIFT;
    const top = isOnFloor ? Math.max(floor, feetY) : feetY;
    const hit = this.physics.castFloor(
      this.probe.set(x, top, z),
      MountPath.GROUND_REACH,
      this.hit,
    );
    const { y } = hit.point;
    const isStep =
      hit.hit &&
      y > terrain + MountPath.OBJECT_LIFT &&
      y <= top + this.config.path.stepUp;
    return isStep ? y : terrain;
  }

  public depth(x: number, z: number): number {
    return WATER.level - this.heightField.getHeight(x, z);
  }

  public wading(position: THREE.Vector3): number {
    const { x, y, z } = position;
    return WATER.level - this.ground(x, z, y);
  }

  public clearance(
    position: THREE.Vector3,
    yaw: number,
    distance: number,
  ): number {
    const reach = Math.min(
      this.wallDistance(position, yaw, distance),
      this.keepOutDistance(position, yaw, distance),
      this.bodyDistance(position, yaw, distance),
    );
    return Math.min(reach, this.slopeDistance(position, yaw, reach));
  }

  public isWall(x: number, z: number): boolean {
    return this.petGround.isWall(x, z, 'mount');
  }

  public fits(position: THREE.Vector3, yaw: number): boolean {
    this.setBody(position, yaw);
    return !this.physics.pushOut(
      this.body,
      this.bodyCentre,
      this.bodyTurn,
      MountPath.PUSH_SLACK,
      this.push,
    );
  }

  public pushOut(position: THREE.Vector3, yaw: number): boolean {
    for (let i = 0; i < MountPath.PUSHES; i++) {
      if (this.fits(position, yaw)) return true;
      position.add(this.push);
    }
    return this.fits(position, yaw);
  }

  public findLevel(
    position: THREE.Vector3,
    yaw: number,
    target: THREE.Vector3,
  ): boolean {
    const { reach, spread } = this.config.levelOff;
    const { LEVEL_DIRECTIONS, LEVEL_STEP } = MountPath;
    for (let run = LEVEL_STEP; run <= reach; run += LEVEL_STEP) {
      for (let i = 0; i < LEVEL_DIRECTIONS; i++) {
        const side = i % 2 === 0 ? 1 : -1;
        const heading =
          yaw + (side * Math.ceil(i / 2) * Math.PI * 2) / LEVEL_DIRECTIONS;
        const x = position.x + Math.sin(heading) * run;
        const z = position.z + Math.cos(heading) * run;
        const y = this.ground(x, z, position.y);
        if (WATER.level - y > this.config.wadeDepth || this.isSlide(x, z, y))
          continue;
        if (this.footSpread(x, y, z, heading) > spread * MountPath.LEVEL_SHARE)
          continue;
        if (this.clearance(position, heading, run) < run) continue;
        target.set(x, y, z);
        return true;
      }
    }
    return false;
  }

  public stand(x: number, z: number, target: THREE.Vector3): void {
    target.set(x, this.petGround.getHeight(x, z), z);
  }

  public isOpen(position: THREE.Vector3, yaw: number): boolean {
    const { x, y, z } = position;
    const { spread } = this.config.levelOff;
    const room = this.config.path.nose;
    return (
      !this.isInKeepOut(x, z) &&
      this.fits(position, yaw) &&
      WATER.level - y <= this.config.wadeDepth &&
      !this.isSlide(x, z, y) &&
      this.footSpread(x, y, z, yaw) <= spread * MountPath.LEVEL_SHARE &&
      this.clearance(position, yaw, room) >= room &&
      this.clearance(position, yaw + Math.PI, room) >= room
    );
  }

  public canJump(position: THREE.Vector3, yaw: number): boolean {
    const jump = this.config.tricks?.jump;
    if (!jump) return false;
    const { distance, runUp, clears, maxStep } = jump;
    const { rayHeights, nose, sample, seaRadius, minClear } = this.config.path;
    const slack = minClear / 2;
    if (this.wallDistance(position, yaw, runUp) < runUp - slack) return false;
    const over = rayHeights.map(
      (height) => height + clears - (rayHeights[0] ?? 0),
    );
    if (this.wallDistance(position, yaw, distance, over) < distance - slack)
      return false;

    const sin = Math.sin(yaw);
    const cos = Math.cos(yaw);
    const samples = Math.floor((distance - nose) / sample);
    for (let i = 0; i <= samples; i++) {
      const along = nose + i * sample;
      const height = this.heightField.getHeight(
        position.x + sin * along,
        position.z + cos * along,
      );
      if (height > position.y + clears) return false;
    }
    const landing = new THREE.Vector3(
      position.x + sin * distance,
      position.y,
      position.z + cos * distance,
    );
    landing.y = this.ground(landing.x, landing.z, position.y);
    return (
      this.keepOutDistance(position, yaw, distance) >= distance - slack &&
      Math.abs(landing.y - position.y) <= maxStep &&
      WATER.level - landing.y <= this.config.wadeDepth &&
      Math.hypot(landing.x, landing.z) < seaRadius &&
      !this.isSlide(landing.x, landing.z, landing.y) &&
      this.clearance(landing, yaw, runUp) >= runUp - slack
    );
  }

  public standSpot(
    position: THREE.Vector3,
    yaw: number,
    distance: number,
    target: THREE.Vector3,
  ): boolean {
    const { maxStep } = this.config.dismount;
    target.set(
      position.x + Math.sin(yaw) * distance,
      position.y,
      position.z + Math.cos(yaw) * distance,
    );
    target.y = this.ground(target.x, target.z, position.y);
    if (Math.abs(target.y - position.y) > maxStep) return false;
    if (WATER.level - target.y >= PLAYER.swim.minDepth) return false;
    if (this.isSlide(target.x, target.z, target.y)) return false;
    return this.hasRoom(position, yaw, distance);
  }

  public swimSpot(
    position: THREE.Vector3,
    yaw: number,
    distance: number,
    target: THREE.Vector3,
  ): boolean {
    target.set(
      position.x + Math.sin(yaw) * distance,
      PlayerSwim.restFeetY(),
      position.z + Math.cos(yaw) * distance,
    );
    return (
      this.depth(target.x, target.z) >= PLAYER.swim.minDepth &&
      this.hasRoom(position, yaw, distance)
    );
  }

  private hasRoom(
    position: THREE.Vector3,
    yaw: number,
    distance: number,
  ): boolean {
    const reach = distance + PLAYER.radius;
    return this.config.path.rayHeights.every(
      (height) => this.cast(position, yaw, 0, height, reach) >= reach,
    );
  }

  private isInKeepOut(x: number, z: number): boolean {
    return this.keepOuts.some(
      (area) => Math.hypot(x - area.x, z - area.z) < area.radius,
    );
  }

  private keepOutDistance(
    position: THREE.Vector3,
    yaw: number,
    distance: number,
  ): number {
    const sin = Math.sin(yaw);
    const cos = Math.cos(yaw);
    let nearest = distance;
    for (const { x, z, radius } of this.keepOuts) {
      const toX = x - position.x - sin * this.config.path.nose;
      const toZ = z - position.z - cos * this.config.path.nose;
      const ahead = toX * sin + toZ * cos;
      const aside = toX * cos - toZ * sin;
      if (ahead <= 0 || Math.abs(aside) >= radius) continue;
      const entry = ahead - Math.sqrt(radius * radius - aside * aside);
      nearest = Math.min(nearest, Math.max(0, entry));
    }
    return nearest;
  }

  private setBody(position: THREE.Vector3, yaw: number): void {
    const { body, path, feetSpan } = this.config;
    const { x, z } = position;
    const sin = Math.sin(yaw);
    const cos = Math.cos(yaw);
    const y = this.ground(x, z, position.y);
    const front = this.ground(x + sin * feetSpan, z + cos * feetSpan, y);
    const hind = this.ground(x - sin * feetSpan, z - cos * feetSpan, y);
    const pitch = -Math.atan2(front - hind, feetSpan * 2);
    this.bodyTurn.setFromEuler(this.bodyAngles.set(pitch, yaw, 0));
    this.bodyCentre
      .set(
        0,
        (path.stepUp + body.centre + body.height / 2) / 2,
        (path.nose - body.length / 2) / 2,
      )
      .applyQuaternion(this.bodyTurn);
    this.bodyCentre.x += x;
    this.bodyCentre.y += y;
    this.bodyCentre.z += z;
  }

  private bodyDistance(
    position: THREE.Vector3,
    yaw: number,
    distance: number,
  ): number {
    this.setBody(position, yaw);
    this.direction.set(0, 0, 1).applyQuaternion(this.bodyTurn);
    return this.physics.sweep(
      this.sweptBody,
      this.bodyCentre,
      this.bodyTurn,
      this.direction,
      distance,
    );
  }

  private wallDistance(
    position: THREE.Vector3,
    yaw: number,
    distance: number,
    rayHeights: readonly number[] = this.config.path.rayHeights,
  ): number {
    const { nose, sides } = this.config.path;
    let nearest = nose + distance;
    for (const height of rayHeights) {
      for (const side of [0, sides, -sides]) {
        nearest = this.cast(position, yaw, side, height, nearest);
      }
    }
    return Math.max(0, nearest - nose);
  }

  private cast(
    position: THREE.Vector3,
    yaw: number,
    side: number,
    height: number,
    distance: number,
  ): number {
    const sin = Math.sin(yaw);
    const cos = Math.cos(yaw);
    const hit = this.physics.castRay(
      this.probe.set(
        position.x + cos * side,
        position.y + height,
        position.z - sin * side,
      ),
      this.direction.set(sin, 0, cos),
      distance,
      this.hit,
      this.player.rigidBody,
    );
    const isLeaving =
      hit.distance === 0 && this.physics.leadsOut(hit, this.direction);
    const isWall =
      hit.hit &&
      !isLeaving &&
      Math.abs(hit.normal.y) < this.config.path.floorNormal &&
      !this.isTerrain(hit.point) &&
      !this.isStair(hit.point, sin, cos);
    return isWall ? Math.min(distance, hit.distance) : distance;
  }

  private footSpread(x: number, y: number, z: number, yaw: number): number {
    const sin = Math.sin(yaw) * this.config.feetSpan;
    const cos = Math.cos(yaw) * this.config.feetSpan;
    const front = this.ground(x + sin, z + cos, y);
    const hind = this.ground(x - sin, z - cos, y);
    return Math.max(y, front, hind) - Math.min(y, front, hind);
  }

  private isTerrain(point: THREE.Vector3): boolean {
    return (
      point.y <=
      this.heightField.getHeight(point.x, point.z) + MountPath.OBJECT_LIFT
    );
  }

  private isStair(point: THREE.Vector3, sin: number, cos: number): boolean {
    const x = point.x + sin * MountPath.STAIR_LOOK;
    const z = point.z + cos * MountPath.STAIR_LOOK;
    const floor = this.petGround.getHeight(x, z);
    const { OBJECT_LIFT } = MountPath;
    return (
      floor > this.heightField.getHeight(x, z) + OBJECT_LIFT &&
      point.y <= floor + OBJECT_LIFT &&
      !this.isWall(x, z)
    );
  }

  private crossesBank(
    x: number,
    z: number,
    yaw: number,
    isUphill: boolean,
  ): boolean {
    const { bank } = this.config.path;
    const sin = Math.sin(yaw);
    const cos = Math.cos(yaw);
    for (let run = 0; run <= bank.reach; run += MountPath.BANK_STEP) {
      const pointX = x + sin * run;
      const pointZ = z + cos * run;
      const depth = this.depth(pointX, pointZ);
      if (depth < -bank.height) return false;
      if (!isUphill && depth >= this.config.wadeDepth) return true;
      if (
        isUphill &&
        depth < this.config.wadeDepth &&
        !this.isSlide(pointX, pointZ, WATER.level - depth)
      )
        return true;
    }
    return false;
  }

  private isSlide(x: number, z: number, groundY: number): boolean {
    const { gradient, heightField } = this;
    const { radius, maxWalkableSlope } = PLAYER;
    const isOnObject =
      groundY > heightField.getHeight(x, z) + this.config.path.stepUp / 2;
    if (isOnObject) return false;
    heightField.getGradient(x, z, radius, gradient);
    const rise = Math.hypot(gradient.x, gradient.z) / (2 * radius);
    const slope = THREE.MathUtils.radToDeg(Math.atan(rise));
    return slope > maxWalkableSlope && heightField.isCliff(x, z);
  }

  private slopeDistance(
    position: THREE.Vector3,
    yaw: number,
    distance: number,
  ): number {
    const { sample, maxRise, maxDrop, seaRadius } = this.config.path;
    const sin = Math.sin(yaw);
    const cos = Math.cos(yaw);
    const floor = WATER.level - this.config.floatDepth;
    let last = Math.max(floor, this.ground(position.x, position.z, position.y));
    const isOnSlide = this.isSlide(position.x, position.z, position.y);
    const steps = Math.ceil(distance / sample) + 1;
    for (let step = 0; step <= steps; step++) {
      const run = step === 0 ? this.config.feetSpan : sample;
      const along = this.config.feetSpan + step * sample;
      const x = position.x + sin * along;
      const z = position.z + cos * along;
      const height = Math.max(floor, this.ground(x, z, last));
      const slope = (height - last) / run;
      const isPastSea =
        Math.hypot(x, z) > seaRadius &&
        Math.hypot(x, z) > Math.hypot(position.x, position.z);
      const isSteep = isOnSlide
        ? slope > 0
        : slope > maxRise ||
          slope < -maxDrop ||
          (height > floor && this.isSlide(x, z, height));
      const isBlocked =
        isSteep &&
        !this.crossesBank(x - sin * run, z - cos * run, yaw, slope > 0);
      if (isBlocked || isPastSea) {
        return Math.min(distance, Math.max(0, step - 1) * sample);
      }
      last = height;
    }
    return distance;
  }
}
