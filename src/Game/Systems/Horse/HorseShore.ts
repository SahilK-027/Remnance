import * as THREE from 'three';
import { HORSE } from '../../../Config/horse';
import type { HorseCourse } from '../../../Types/horse';
import type Player from '../../Entities/Player/Player';
import type NavGrid from '../../Sim/Navigation/NavGrid';
import type HorsePath from './HorsePath';
import HorseRoute from './HorseRoute';

export default class HorseShore {
  private static readonly ARRIVED = 0.5; // m

  private readonly player: Player;
  private readonly path: HorsePath;
  private readonly grid: NavGrid;
  private readonly route: HorseRoute;
  private readonly course: HorseCourse;
  private readonly spot: THREE.Vector3; // place tried
  private readonly target: THREE.Vector3; // dry ground he swims to
  private readonly lastSpot: THREE.Vector3; // where he was at the last progress check
  private readonly stuckAt: THREE.Vector3; // where he last got stuck, routes past it are refused
  private hasTarget: boolean;
  private searchFrom: number; // m, the next look starts this far out
  private searchIn: number; // s until he may look for a shore again
  private checkIn: number; // s until the next progress check

  public isActive: boolean;

  public constructor(player: Player, path: HorsePath, navGrid: NavGrid) {
    this.player = player;
    this.path = path;
    this.grid = navGrid;
    this.route = new HorseRoute(path, navGrid);
    this.course = { yaw: 0, distance: 0 };
    this.spot = new THREE.Vector3();
    this.target = new THREE.Vector3();
    this.lastSpot = new THREE.Vector3();
    this.stuckAt = new THREE.Vector3();
    this.hasTarget = false;
    this.searchFrom = 0;
    this.searchIn = 0;
    this.checkIn = 0;
    this.isActive = false;
  }

  public start(): void {
    if (this.isActive) return;
    this.isActive = true;
    this.hasTarget = false;
    this.searchFrom = 0;
    this.searchIn = 0;
    this.stuckAt.setScalar(Infinity);
  }

  public stop(): void {
    this.isActive = false;
  }

  public follow(delta: number, position: THREE.Vector3): HorseCourse | null {
    const { course, player, target } = this;
    const { stuckAfter } = HORSE.call;
    this.searchIn -= delta;
    const beside = Math.hypot(
      player.position.x - position.x,
      player.position.z - position.z,
    );
    if (beside < HORSE.roam.waitNear) {
      this.checkIn = stuckAfter;
      this.lastSpot.copy(position);
      return null;
    }
    if (!this.hasTarget && !this.search(position)) return null;
    if (!this.hasProgress(delta, position)) return null;
    course.distance = Math.hypot(target.x - position.x, target.z - position.z);
    if (course.distance < HorseShore.ARRIVED) {
      this.stop();
      return null;
    }
    course.yaw = this.route.heading(position, target.x, target.z);
    return course;
  }

  public land(position: THREE.Vector3): boolean {
    this.searchFrom = 0;
    this.stuckAt.setScalar(Infinity);
    if (!this.findShore(position)) return false;
    position.copy(this.target);
    this.stop();
    return true;
  }

  private search(position: THREE.Vector3): boolean {
    if (this.searchIn > 0) return false;
    this.hasTarget = this.findShore(position);
    this.searchIn = this.searchFrom > 0 ? HORSE.shore.retry : HORSE.shore.rest;
    this.checkIn = HORSE.call.stuckAfter;
    this.lastSpot.copy(position);
    return this.hasTarget;
  }

  private hasProgress(delta: number, position: THREE.Vector3): boolean {
    this.checkIn -= delta;
    if (this.checkIn > 0) return true;
    this.checkIn = HORSE.call.stuckAfter;
    const isMoving =
      this.lastSpot.distanceTo(position) >= HORSE.call.stuckWithin;
    this.lastSpot.copy(position);
    if (isMoving) return true;
    this.stuckAt.copy(position);
    this.hasTarget = false;
    this.searchIn = 0;
    return false;
  }

  private findShore(position: THREE.Vector3): boolean {
    const { directions, step } = HORSE.shore;
    const { grid, route, spot, target } = this;
    const region = grid.regionAt(position.x, position.z);
    const reach: number = HORSE.shore.reach;
    let searches: number = HORSE.shore.searches;
    let hasFallback = false;
    const first = this.searchFrom + step;
    this.searchFrom = 0;
    for (let radius = first; radius <= reach; radius += step) {
      for (let i = 0; i < directions; i++) {
        const heading = (i / directions) * Math.PI * 2;
        const x = position.x + Math.sin(heading) * radius;
        const z = position.z + Math.cos(heading) * radius;
        if (!this.isDry(x, z, heading, region)) continue;
        if (searches === 0) {
          this.searchFrom = radius - step;
          return this.useFallback(hasFallback, position, region);
        }
        searches--;
        if (!route.plan(position, x, z, region)) continue;
        if (route.isRideable(position, 0, this.stuckAt)) {
          target.copy(spot);
          return true;
        }
        if (!hasFallback) target.copy(spot);
        hasFallback = true;
      }
    }
    return this.useFallback(hasFallback, position, region);
  }

  private useFallback(
    hasFallback: boolean,
    position: THREE.Vector3,
    region: number,
  ): boolean {
    const { route, target } = this;
    return hasFallback && route.plan(position, target.x, target.z, region);
  }

  private isDry(x: number, z: number, yaw: number, region: number): boolean {
    const { path, spot } = this;
    if (path.depth(x, z) > -HORSE.roam.dryness) return false;
    if (!this.grid.walkable(x, z, region)) return false;
    path.stand(x, z, spot);
    return path.isOpen(spot, yaw);
  }
}
