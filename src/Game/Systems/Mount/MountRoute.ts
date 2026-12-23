import * as THREE from 'three';
import type { MountConfig } from '../../../Types/mount';
import type { NavPath } from '../../../Types/navigation';
import type NavGrid from '../../Sim/Navigation/NavGrid';
import PathFinder from '../../Sim/Navigation/PathFinder';
import type MountPath from './MountPath';

export default class MountRoute {
  private static readonly CHECK_STEP = 5; // m of a route checked at a time, so the rays follow the ground

  private readonly config: MountConfig;
  private readonly path: MountPath;
  private readonly finder: PathFinder;
  private readonly route: NavPath;
  private readonly leg: THREE.Vector3;
  private corner: number;

  public constructor(config: MountConfig, path: MountPath, navGrid: NavGrid) {
    this.config = config;
    this.path = path;
    this.finder = new PathFinder(navGrid);
    this.route = PathFinder.createPath();
    this.leg = new THREE.Vector3();
    this.corner = 0;
  }

  public get isOnLastLeg(): boolean {
    return this.corner >= this.route.count - 1;
  }

  public plan(
    from: THREE.Vector3,
    x: number,
    z: number,
    region: number,
  ): boolean {
    this.finder.findPath(from.x, from.z, x, z, region, this.route);
    this.corner = 0;
    return this.route.reached;
  }

  public heading(
    position: THREE.Vector3,
    goalX: number,
    goalZ: number,
  ): number {
    const { route } = this;
    while (
      this.corner < route.count - 1 &&
      this.cornerDistance(position) < this.config.call.corner
    )
      this.corner++;
    const x = route.points[this.corner * 2] ?? goalX;
    const z = route.points[this.corner * 2 + 1] ?? goalZ;
    return Math.atan2(x - position.x, z - position.z);
  }

  public isRideable(
    from: THREE.Vector3,
    stopAt: number,
    stuckAt: THREE.Vector3,
  ): boolean {
    const { leg, path, route } = this;
    leg.copy(from);
    for (let i = 0; i < route.count; i++) {
      const x = route.points[i * 2] ?? leg.x;
      const z = route.points[i * 2 + 1] ?? leg.z;
      const yaw = Math.atan2(x - leg.x, z - leg.z);
      const shorter = i === route.count - 1 ? stopAt : 0;
      let left = Math.hypot(x - leg.x, z - leg.z) - shorter;
      while (left > 0) {
        if (leg.distanceTo(stuckAt) < this.config.call.avoid) return false;
        const run = Math.min(left, MountRoute.CHECK_STEP);
        if (path.clearance(leg, yaw, run) < run) return false;
        path.stand(
          leg.x + Math.sin(yaw) * run,
          leg.z + Math.cos(yaw) * run,
          leg,
        );
        left -= run;
      }
    }
    return true;
  }

  public rideTime(from: THREE.Vector3): number {
    const { gallop, swim, wade } = this.config.speed;
    const { path, route } = this;
    let { x, z } = from;
    let time: number = this.config.call.slowing;
    for (let i = this.corner; i < route.count; i++) {
      const nextX = route.points[i * 2] ?? x;
      const nextZ = route.points[i * 2 + 1] ?? z;
      const length = Math.hypot(nextX - x, nextZ - z);
      const steps = Math.ceil(length / MountRoute.CHECK_STEP);
      for (let step = 0; step < steps; step++) {
        const along = (step + 0.5) / steps;
        const depth = path.depth(
          x + (nextX - x) * along,
          z + (nextZ - z) * along,
        );
        let speed: number = gallop;
        if (depth > this.config.wadeDepth) speed = wade;
        if (depth > this.config.floatDepth) speed = swim;
        time += length / steps / speed;
      }
      x = nextX;
      z = nextZ;
    }
    return time;
  }

  private cornerDistance(position: THREE.Vector3): number {
    const { points } = this.route;
    return Math.hypot(
      (points[this.corner * 2] ?? position.x) - position.x,
      (points[this.corner * 2 + 1] ?? position.z) - position.z,
    );
  }
}
