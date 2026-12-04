import * as THREE from 'three';
import { NAVIGATION } from '../../../../Config/navigation';
import { SHIO } from '../../../../Config/shio';
import type {
  NavPath,
  NavPoint,
  SteerAgent,
} from '../../../../Types/navigation';
import type { ShioBody } from '../../../../Types/shio';
import type NavGrid from '../../../Sim/Navigation/NavGrid';
import PathFinder from '../../../Sim/Navigation/PathFinder';
import Steering from '../../../Sim/Navigation/Steering';

export default class ShioNav {
  private static readonly STEER_NEAR = 14; // m, nearer in plain sight he steers straight
  private static readonly GOAL_MOVED = 2.25; // m² the goal moves before a fresh path
  private static readonly WAYPOINT_REACHED = 1.4; // m²
  private static readonly SKIP_EVERY = 3; // frames between waypoint sight skips
  private static readonly ARRIVE = 2.5; // m he eases off over at a path's end
  private static readonly ARRIVE_FLOOR = 0.35; // share of speed kept arriving
  private static readonly REPATH = 0.45; // s between path searches
  private static readonly GRAZE_ANGLES = [0.35, -0.35, 0.7, -0.7]; // rad off the heading a blocked step slides along a rim
  private static readonly OFF_GRID_ANGLES = [
    0, 0.35, -0.35, 0.7, -0.7, 1.2, -1.2,
  ]; // rad off the step tried round a trunk or rock
  private static readonly AXIS_SHARE = 0.2; // an axis part this small of the step is not tried alone
  private static readonly CLEAR_RINGS = [0.5, 1, 1.5]; // m out a placed spot inside a trunk or rock is moved
  private static readonly CLEAR_HEADINGS = 8;
  private static readonly BRAKE = 6; // m/s², he slows so he could stop by the goal at this rate
  private static readonly SLOWEST = 1.4; // m/s the brake never goes under

  private readonly grid: NavGrid;
  private readonly paths: PathFinder;
  private readonly steering: Steering;
  private readonly agent: SteerAgent;
  private readonly path: NavPath;
  private pathIndex: number;
  private pathTime: number; // s until the next search
  private goalX: number; // m, the goal the path was found for
  private goalZ: number;
  private frame: number;

  public readonly point: NavPoint; // the last spot a nearest search found
  public region: number; // region id he walks in
  public isBlocked: boolean; // this frame's step found no way on
  public isOffGrid: boolean; // straight at Inyo, kept only off trunks and rocks: crossing a region border or cut off from her

  public constructor(grid: NavGrid) {
    this.grid = grid;
    grid.regionMask = NAVIGATION.companionAllowed;
    this.paths = new PathFinder(grid);
    this.steering = new Steering(grid);
    this.agent = Steering.createAgent();
    this.path = PathFinder.createPath();
    this.pathIndex = 0;
    this.pathTime = 0;
    this.goalX = Number.NaN;
    this.goalZ = Number.NaN;
    this.frame = 0;
    this.point = { x: 0, z: 0 };
    this.region = 0;
    this.isBlocked = false;
    this.isOffGrid = false;
  }

  public regionAt(x: number, z: number): number {
    return this.grid.regionAt(x, z);
  }

  public isOpen(x: number, z: number, island = -1): boolean {
    const grid = this.grid;
    return (
      grid.walkable(x, z, this.region) &&
      grid.islandSize(x, z) >= SHIO.nav.minIsland &&
      (island < 0 || grid.islandAt(x, z) === island)
    );
  }

  public nearestOpen(
    x: number,
    z: number,
    radius: number,
    island = -1,
  ): boolean {
    return this.grid.nearestWalkable(
      x,
      z,
      this.region,
      this.point,
      radius,
      SHIO.nav.minIsland,
      island,
    );
  }

  public isOpenIn(x: number, z: number, region: number): boolean {
    return this.grid.walkable(x, z, region);
  }

  public islandAt(x: number, z: number): number {
    return this.grid.islandAt(x, z);
  }

  public clearSpot(point: NavPoint): void {
    const grid = this.grid;
    if (grid.overlap(point.x, point.z) <= 0) return;
    for (const ring of ShioNav.CLEAR_RINGS)
      for (let i = 0; i < ShioNav.CLEAR_HEADINGS; i++) {
        const angle = (i / ShioNav.CLEAR_HEADINGS) * Math.PI * 2;
        const x = point.x + Math.sin(angle) * ring;
        const z = point.z + Math.cos(angle) * ring;
        if (grid.overlap(x, z) > 0 || !grid.walkable(x, z, this.region))
          continue;
        point.x = x;
        point.z = z;
        return;
      }
  }

  public reset(): void {
    this.pathTime = 0;
    this.path.count = 0;
    this.goalX = Number.NaN;
    this.agent.lastDirection = -1;
    this.isBlocked = false;
  }

  public flipSide(): void {
    this.agent.side = -this.agent.side;
    this.pathTime = 0;
  }

  public chase(
    body: ShioBody,
    goalX: number,
    goalZ: number,
    speed: number,
    delta: number,
    stopIn = Math.hypot(goalX - body.x, goalZ - body.z),
  ): void {
    this.frame++;
    speed = Math.min(
      speed,
      Math.max(ShioNav.SLOWEST, Math.sqrt(2 * ShioNav.BRAKE * stopIn)),
    );
    body.wantedSpeed = speed;
    if (this.isOffGrid) {
      body.wantedYaw = Math.atan2(goalX - body.x, goalZ - body.z);
      return;
    }
    const grid = this.grid;
    if (
      Math.hypot(goalX - body.x, goalZ - body.z) < ShioNav.STEER_NEAR &&
      grid.lineOfSight(body.x, body.z, goalX, goalZ, this.region)
    ) {
      this.pathTime = 0;
      this.steer(body, goalX, goalZ, speed);
      return;
    }
    const path = this.path;
    this.pathTime -= delta;
    const isMoved =
      Number.isNaN(this.goalX) ||
      (goalX - this.goalX) ** 2 + (goalZ - this.goalZ) ** 2 >
        ShioNav.GOAL_MOVED;
    if (this.pathTime <= 0 || isMoved || this.pathIndex >= path.count) {
      this.paths.findPath(body.x, body.z, goalX, goalZ, this.region, path);
      this.pathIndex = 0;
      this.pathTime = ShioNav.REPATH * THREE.MathUtils.randFloat(0.8, 1.2);
      this.goalX = goalX;
      this.goalZ = goalZ;
    }
    if (path.count === 0) {
      body.wantedSpeed = 0;
      return;
    }
    const points = path.points;
    while (this.pathIndex < path.count - 1) {
      const i = this.pathIndex * 2;
      const nextX = points[i + 2] ?? 0;
      const nextZ = points[i + 3] ?? 0;
      if (
        ((points[i] ?? 0) - body.x) ** 2 +
          ((points[i + 1] ?? 0) - body.z) ** 2 <
          ShioNav.WAYPOINT_REACHED ||
        (this.frame % ShioNav.SKIP_EVERY === 0 &&
          grid.lineOfSight(body.x, body.z, nextX, nextZ, this.region))
      )
        this.pathIndex++;
      else break;
    }
    const end = (path.count - 1) * 2;
    const left = Math.hypot(
      (points[end] ?? 0) - body.x,
      (points[end + 1] ?? 0) - body.z,
    );
    const arriving =
      left < ShioNav.ARRIVE
        ? speed * Math.max(ShioNav.ARRIVE_FLOOR, left / ShioNav.ARRIVE)
        : speed;
    this.steer(
      body,
      points[this.pathIndex * 2] ?? 0,
      points[this.pathIndex * 2 + 1] ?? 0,
      arriving,
    );
  }

  public move(body: ShioBody, stepX: number, stepZ: number): void {
    this.isBlocked = false;
    if (this.isOffGrid) {
      this.moveOffGrid(body, stepX, stepZ);
      return;
    }
    const grid = this.grid;
    const region = this.region;
    const { x, z } = body;
    if (grid.canStep(x, z, x + stepX, z + stepZ, region)) {
      body.x += stepX;
      body.z += stepZ;
    } else if (
      Math.abs(stepX) > Math.abs(stepZ) * ShioNav.AXIS_SHARE &&
      grid.canStep(x, z, x + stepX, z, region)
    )
      body.x += stepX;
    else if (
      Math.abs(stepZ) > Math.abs(stepX) * ShioNav.AXIS_SHARE &&
      grid.canStep(x, z, x, z + stepZ, region)
    )
      body.z += stepZ;
    else if (!this.graze(body, Math.hypot(stepX, stepZ), body.yaw)) {
      this.isBlocked = true;
      body.speed *= 0.5;
    }
  }

  public canStep(body: ShioBody, toX: number, toZ: number): boolean {
    return this.isOffGrid
      ? this.isClear(body.x, body.z, toX, toZ)
      : this.grid.canStep(body.x, body.z, toX, toZ, this.region);
  }

  private steer(
    body: ShioBody,
    towardX: number,
    towardZ: number,
    speed: number,
  ): void {
    const agent = this.agent;
    agent.x = body.x;
    agent.z = body.z;
    agent.yaw = body.yaw;
    body.wantedYaw = this.steering.steer(
      agent,
      towardX - body.x,
      towardZ - body.z,
      this.region,
      Math.max(body.speed, speed * 0.6),
    );
    body.wantedSpeed = speed;
  }

  private moveOffGrid(body: ShioBody, stepX: number, stepZ: number): void {
    const length = Math.hypot(stepX, stepZ);
    for (const angle of ShioNav.OFF_GRID_ANGLES) {
      const yaw = Math.atan2(stepX, stepZ) + angle;
      const toX = body.x + Math.sin(yaw) * length;
      const toZ = body.z + Math.cos(yaw) * length;
      if (!this.isClear(body.x, body.z, toX, toZ)) continue;
      body.x = toX;
      body.z = toZ;
      return;
    }
    this.isBlocked = true;
    body.speed *= 0.5;
  }

  private isClear(
    fromX: number,
    fromZ: number,
    toX: number,
    toZ: number,
  ): boolean {
    const grid = this.grid;
    const depth = grid.overlap(toX, toZ);
    return depth <= 1e-4 || depth < grid.overlap(fromX, fromZ) - 1e-4;
  }

  private graze(body: ShioBody, length: number, yaw: number): boolean {
    for (const angle of ShioNav.GRAZE_ANGLES) {
      const stepX = Math.sin(yaw + angle) * length;
      const stepZ = Math.cos(yaw + angle) * length;
      if (
        this.grid.canStep(
          body.x,
          body.z,
          body.x + stepX,
          body.z + stepZ,
          this.region,
        )
      ) {
        body.x += stepX;
        body.z += stepZ;
        return true;
      }
    }
    return false;
  }
}
