import * as THREE from 'three';
import type { MountConfig, MountCourse } from '../../../Types/mount';
import type Player from '../../Entities/Player/Player';
import { shortestAngle } from '../../Utils/angle';
import { rollRange } from '../../Utils/random';
import type MountPath from './MountPath';

export default class MountRoam {
  private static readonly TRIES = 10;
  private static readonly ARRIVED = 0.35;
  private static readonly BERTH = 1; // m past waitNear his own spots keep from Inyo
  private static readonly FACING = 0.12;

  private readonly config: MountConfig;
  private readonly player: Player;
  private readonly path: MountPath;
  private readonly course: MountCourse;
  private readonly home: THREE.Vector3;
  private readonly target: THREE.Vector3;
  private mode: 'rest' | 'walk' | 'face';
  private hasHome: boolean;
  private restFor: number;
  private walkFor: number;

  public constructor(config: MountConfig, player: Player, path: MountPath) {
    this.config = config;
    this.player = player;
    this.path = path;
    this.course = { yaw: 0, distance: 0 };
    this.home = new THREE.Vector3();
    this.target = new THREE.Vector3();
    this.mode = 'rest';
    this.hasHome = false;
    this.restFor = 0;
    this.walkFor = 0;
  }

  public stop(): void {
    this.mode = 'rest';
    this.hasHome = false;
  }

  public follow(
    delta: number,
    position: THREE.Vector3,
    yaw: number,
    isSettled: boolean,
  ): MountCourse | null {
    if (!this.hasHome) {
      this.home.copy(position);
      this.hasHome = true;
      this.rest();
    }
    this.restFor -= delta;
    if (this.mode === 'rest' && this.restFor <= 0 && isSettled)
      this.choose(position, yaw);
    if (this.mode === 'face') return this.face(position, yaw);
    if (this.mode === 'walk') return this.walk(delta, position);
    return null;
  }

  public lookAngle(position: THREE.Vector3, yaw: number): number {
    const { within, arc } = this.config.roam.look;
    if (this.playerDistance(position) > within) return 0;
    const angle = shortestAngle(yaw, this.playerHeading(position));
    return Math.abs(angle) <= arc ? angle : 0;
  }

  private choose(position: THREE.Vector3, yaw: number): void {
    const { waitNear, faceWithin, faceChance } = this.config.roam;
    const distance = this.playerDistance(position);
    this.rest();
    if (distance < waitNear) return;
    if (distance < faceWithin && Math.random() < faceChance) {
      this.mode = 'face';
      return;
    }
    if (this.findSpot(position, yaw)) this.mode = 'walk';
  }

  private face(position: THREE.Vector3, yaw: number): MountCourse | null {
    const { course } = this;
    course.yaw = this.playerHeading(position);
    course.distance = 0;
    const isFacing =
      Math.abs(shortestAngle(yaw, course.yaw)) < MountRoam.FACING;
    const isGone = this.playerDistance(position) > this.config.roam.faceWithin;
    if (!isFacing && !isGone) return course;
    this.rest();
    return null;
  }

  private walk(delta: number, position: THREE.Vector3): MountCourse | null {
    const { course, target } = this;
    const x = target.x - position.x;
    const z = target.z - position.z;
    course.yaw = Math.atan2(x, z);
    course.distance = Math.hypot(x, z);
    this.walkFor -= delta;
    const isDone =
      course.distance < MountRoam.ARRIVED ||
      this.walkFor <= 0 ||
      this.playerDistance(position) < this.config.roam.waitNear;
    if (!isDone) return course;
    this.rest();
    return null;
  }

  private rest(): void {
    this.mode = 'rest';
    this.restFor = rollRange(this.config.roam.pause);
  }

  private findSpot(position: THREE.Vector3, yaw: number): boolean {
    const { radius, steps, arc, giveUp } = this.config.roam;
    const { home, path, target } = this;
    const berth = this.config.roam.waitNear + MountRoam.BERTH;
    for (let i = 0; i < MountRoam.TRIES; i++) {
      const heading = yaw + (Math.random() * 2 - 1) * arc;
      const run = rollRange(steps);
      const x = position.x + Math.sin(heading) * run;
      const z = position.z + Math.cos(heading) * run;
      if (Math.hypot(x - home.x, z - home.z) > radius) continue;
      if (this.playerDistance(target.set(x, 0, z)) < berth) continue;
      if (path.depth(x, z) > -this.config.roam.dryness) continue;
      path.stand(x, z, target);
      if (!path.isOpen(target, heading)) continue;
      if (path.clearance(position, heading, run) < run) continue;
      this.walkFor = giveUp;
      return true;
    }
    return false;
  }

  private playerDistance({ x, z }: THREE.Vector3): number {
    const { position } = this.player;
    return Math.hypot(position.x - x, position.z - z);
  }

  private playerHeading({ x, z }: THREE.Vector3): number {
    const { position } = this.player;
    return Math.atan2(position.x - x, position.z - z);
  }
}
