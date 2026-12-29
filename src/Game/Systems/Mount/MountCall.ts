import * as THREE from 'three';
import type {
  MountCallSetup,
  MountConfig,
  MountCourse,
} from '../../../Types/mount';
import type { NavPoint } from '../../../Types/navigation';
import type Player from '../../Entities/Player/Player';
import type NavGrid from '../../Sim/Navigation/NavGrid';
import type MountFollow from './MountFollow';
import type MountPath from './MountPath';
import MountRoute from './MountRoute';

export default class MountCall {
  private static readonly DIRECTIONS = 16;
  private static readonly DIRECT_GAP = 1; // distance from Inyo to the goal within which he heads for her, not it
  private static readonly UNSURE = 60; // time added to a route he may not manage, so any other is picked first
  private static readonly VIEW_RADIUS = 3; // round him that must be off screen
  private static readonly VIEW_HEIGHT = 1.2;

  private readonly config: MountConfig;
  private readonly player: Player;
  private readonly path: MountPath;
  private readonly grid: NavGrid;
  private readonly camera: THREE.Camera;
  private readonly route: MountRoute;
  private readonly follower: MountFollow | null;
  private readonly goal: NavPoint;
  private readonly course: MountCourse;
  private readonly spot: THREE.Vector3;
  private readonly fallback: THREE.Vector3; // quickest spot that is not in time
  private readonly lastSpot: THREE.Vector3;
  private readonly stuckAt: THREE.Vector3; // where he last got stuck, routes past it are refused
  private readonly view: THREE.Frustum;
  private readonly viewMatrix: THREE.Matrix4;
  private readonly bounds: THREE.Sphere;
  private goalGap: number; // distance from Inyo to the goal when it was set
  private planIn: number; // time until the route follows Inyo
  private checkIn: number;
  private movesLeft: number;
  private hurriesLeft: number;
  private timeLeft: number;

  public isActive: boolean;

  public constructor(setup: MountCallSetup) {
    this.config = setup.config;
    this.player = setup.player;
    this.path = setup.path;
    this.grid = setup.navGrid;
    this.camera = setup.camera;
    this.follower = setup.follow;
    this.route = new MountRoute(setup.config, setup.path, setup.navGrid);
    this.goal = { x: 0, z: 0 };
    this.course = { yaw: 0, distance: 0 };
    this.spot = new THREE.Vector3();
    this.fallback = new THREE.Vector3();
    this.lastSpot = new THREE.Vector3();
    this.stuckAt = new THREE.Vector3();
    this.view = new THREE.Frustum();
    this.viewMatrix = new THREE.Matrix4();
    this.bounds = new THREE.Sphere(new THREE.Vector3(), MountCall.VIEW_RADIUS);
    this.goalGap = 0;
    this.planIn = 0;
    this.checkIn = 0;
    this.movesLeft = 0;
    this.hurriesLeft = 0;
    this.timeLeft = 0;
    this.isActive = false;
  }

  public start(position: THREE.Vector3): boolean {
    const { answerAfter, hurries, limit, moves, radii, reach, seenReach } =
      this.config.call;
    this.movesLeft = moves;
    this.hurriesLeft = hurries;
    this.timeLeft = limit - answerAfter;
    this.stuckAt.setScalar(Infinity);
    const distance = this.distanceTo(position);
    if (this.config.follow) {
      this.movesLeft = 0;
      this.isActive = distance <= seenReach && this.plan(position);
      this.resetCheck(position);
      return this.isActive;
    }
    this.updateView();
    const isSeen = distance <= seenReach && this.isOnScreen(position);
    const canWalk =
      (isSeen || distance <= reach) &&
      this.plan(position) &&
      (isSeen ||
        this.route.isRideable(position, this.config.call.stopAt, this.stuckAt));
    const time = canWalk ? this.route.rideTime(position) : Infinity;
    this.isActive =
      time <= this.timeLeft ||
      this.moveCloser(position, radii, time) ||
      (canWalk && this.plan(position));
    this.resetCheck(position);
    return this.isActive;
  }

  public isSeen(position: THREE.Vector3): boolean {
    this.updateView();
    return this.isOnScreen(position);
  }

  public stop(): void {
    this.isActive = false;
  }

  public follow(delta: number, position: THREE.Vector3): MountCourse | null {
    const { course, goal } = this;
    const { lostPast, replan, stopAt } = this.config.call;
    const { isGliding } = this.player;
    if (!isGliding) this.timeLeft -= delta;
    if (
      !isGliding &&
      this.distanceTo(position) > lostPast &&
      !this.start(position)
    )
      return null;
    this.planIn -= delta;
    if (this.planIn <= 0) {
      this.planIn = replan;
      this.plan(position);
      if (!isGliding && !this.config.follow) this.hurry(position);
    }
    if (this.follower) return this.keepBeside(this.follower, delta, position);
    this.checkIn -= delta;
    if (this.checkIn <= 0 && !this.hasProgress(position)) return null;

    course.distance =
      Math.hypot(goal.x - position.x, goal.z - position.z) - stopAt;
    if (course.distance <= 0) {
      this.stop();
      return null;
    }
    course.yaw = this.route.heading(position, goal.x, goal.z);
    return course;
  }

  private keepBeside(
    follower: MountFollow,
    delta: number,
    position: THREE.Vector3,
  ): MountCourse | null {
    const { course, goal, player } = this;
    const { stopAt } = this.config.call;
    const toGoal = Math.hypot(goal.x - position.x, goal.z - position.z);
    const isDirect =
      this.goalGap < MountCall.DIRECT_GAP && this.route.isOnLastLeg;
    const distance = isDirect ? this.distanceTo(position) : toGoal;
    const paceWithin = this.config.follow?.paceWithin ?? 0;
    if (isDirect && distance < paceWithin) follower.pace(position, course);
    else {
      course.distance = distance - stopAt;
      course.yaw = isDirect
        ? Math.atan2(
            player.position.x - position.x,
            player.position.z - position.z,
          )
        : this.route.heading(position, goal.x, goal.z);
    }
    this.checkIn -= delta;
    if (course.distance <= 0) {
      this.resetProgress(position);
      if (player.isMoving) return course;
      this.stop();
      return null;
    }
    return this.checkIn > 0 || this.hasProgress(position) ? course : null;
  }

  private hurry(position: THREE.Vector3): void {
    const { gallopPast, grace, nearRadii } = this.config.call;
    if (this.hurriesLeft === 0 || this.distanceTo(position) <= gallopPast)
      return;
    const time = this.route.rideTime(position);
    if (time <= this.timeLeft + grace) return;
    this.hurriesLeft--;
    if (this.moveCloser(position, nearRadii, time)) this.resetCheck(position);
    else this.plan(position);
  }

  private distanceTo(position: THREE.Vector3): number {
    const { x, z } = this.player.position;
    return Math.hypot(x - position.x, z - position.z);
  }

  private plan(position: THREE.Vector3): boolean {
    const { x, z } = this.player.position;
    const { grid, goal, route } = this;
    const region = grid.regionAt(x, z);
    if (!grid.nearestWalkable(x, z, region, goal, this.config.call.goalSnap))
      return false;
    this.goalGap = Math.hypot(goal.x - x, goal.z - z);
    return route.plan(position, goal.x, goal.z, region);
  }

  private hasProgress(position: THREE.Vector3): boolean {
    const isMoving =
      this.lastSpot.distanceTo(position) >= this.config.call.stuckWithin;
    this.resetCheck(position);
    if (isMoving) return true;
    this.movesLeft--;
    this.stuckAt.copy(position);
    if (
      this.movesLeft < 0 ||
      !this.moveCloser(position, this.config.call.nearRadii, Infinity)
    )
      this.stop();
    this.resetCheck(position);
    return this.isActive;
  }

  private resetCheck(position: THREE.Vector3): void {
    this.resetProgress(position);
    this.planIn = this.config.call.replan;
  }

  private resetProgress(position: THREE.Vector3): void {
    this.lastSpot.copy(position);
    this.checkIn = this.config.call.stuckAfter;
  }

  private moveCloser(
    position: THREE.Vector3,
    radii: readonly number[],
    slowest: number,
  ): boolean {
    const { x, z } = this.player.position;
    const { DIRECTIONS } = MountCall;
    const region = this.grid.regionAt(x, z);
    const bearing = Math.atan2(position.x - x, position.z - z);
    let searches: number = this.config.call.searches;
    let best = slowest;
    let hasFallback = false;
    this.updateView();
    for (let i = 0; i < DIRECTIONS; i++) {
      const side = i % 2 === 0 ? 1 : -1;
      const angle =
        bearing + (side * Math.ceil(i / 2) * Math.PI * 2) / DIRECTIONS;
      for (const radius of radii) {
        const isSpot = this.isGoodSpot(
          x + Math.sin(angle) * radius,
          z + Math.cos(angle) * radius,
          angle + Math.PI,
          region,
          radius >= this.config.call.seenPast,
        );
        if (!isSpot || searches === 0) continue;
        searches--;
        if (!this.plan(this.spot)) continue;
        const isRideable = this.route.isRideable(
          this.spot,
          this.config.call.stopAt,
          this.stuckAt,
        );
        const time =
          this.route.rideTime(this.spot) + (isRideable ? 0 : MountCall.UNSURE);
        if (time >= best) continue;
        if (time <= this.timeLeft) {
          position.copy(this.spot);
          return true;
        }
        this.fallback.copy(this.spot);
        best = time;
        hasFallback = true;
      }
    }
    if (hasFallback) position.copy(this.fallback);
    return hasFallback && this.plan(position);
  }

  private isGoodSpot(
    x: number,
    z: number,
    yaw: number,
    region: number,
    maySee: boolean,
  ): boolean {
    if (!this.grid.walkable(x, z, region)) return false;
    const { spot } = this;
    this.path.stand(x, z, spot);
    return (maySee || !this.isOnScreen(spot)) && this.path.isOpen(spot, yaw);
  }

  private isOnScreen({ x, y, z }: THREE.Vector3): boolean {
    this.bounds.center.set(x, y + MountCall.VIEW_HEIGHT, z);
    return this.view.intersectsSphere(this.bounds);
  }

  private updateView(): void {
    const { camera, viewMatrix } = this;
    this.view.setFromProjectionMatrix(
      viewMatrix.multiplyMatrices(
        camera.projectionMatrix,
        camera.matrixWorldInverse,
      ),
    );
  }
}
