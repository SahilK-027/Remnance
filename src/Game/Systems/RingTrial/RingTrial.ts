import * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { RING_TRIAL } from '../../../Config/ringTrial';
import type { DayPreset } from '../../../Types/dayNight';
import type { RingTrialEvents, RingTrialSetup } from '../../../Types/ringTrial';
import type { TrialTally } from '../../../Types/trialTally';
import EventEmitter from '../../Core/EventEmitter';
import type Player from '../../Entities/Player/Player';
import type HeightField from '../../World/Terrain/HeightField';
import RingMesh from './RingMesh';
import RingUpdraft from './RingUpdraft';
import TrialRing from './TrialRing';

export default class RingTrial {
  private static readonly BALLOON_NAME = 'ring_balloon';

  private readonly player: Player;
  private readonly heightField: HeightField;
  private readonly goal: THREE.Vector3;
  private readonly isRewardTaken: () => boolean;
  private readonly rings: TrialRing[];
  private readonly ringMesh: RingMesh;
  private readonly updraft: RingUpdraft;
  private readonly presences: number[];
  private readonly area: THREE.Box2; // x, z of the whole course
  private readonly from: THREE.Vector3;
  private readonly to: THREE.Vector3;
  private readonly spot: THREE.Vector2;
  private time: number;
  private taken: number;
  private wasGliding: boolean;
  private isGreeted: boolean;

  public readonly group: THREE.Group;
  public readonly events: EventEmitter<RingTrialEvents>;
  public isDone: boolean; // every ring taken in one flight, until she leaves the spire without the reward

  public constructor({
    scene,
    player,
    heightField,
    model,
    goal,
    isRewardTaken,
  }: RingTrialSetup) {
    this.player = player;
    this.goal = goal;
    this.isRewardTaken = isRewardTaken;
    this.heightField = heightField;
    this.group = new THREE.Group();
    this.group.name = 'ringTrial';
    this.events = new EventEmitter();
    const balloon = RingTrial.findMesh(model, RingTrial.BALLOON_NAME);
    this.rings = RING_TRIAL.rings.map(
      (ring, index) => new TrialRing(ring, index),
    );
    this.ringMesh = new RingMesh(balloon, this.rings.length, this.group);
    this.updraft = new RingUpdraft(RING_TRIAL.rings, this.group);
    this.presences = this.rings.map(() => 1);
    this.area = RingTrial.courseArea();
    this.from = new THREE.Vector3();
    this.to = new THREE.Vector3();
    this.spot = new THREE.Vector2();
    this.time = 0;
    this.taken = 0;
    this.wasGliding = false;
    this.isGreeted = false;
    this.isDone = false;
    this.setGroup(scene);
  }

  public get count(): TrialTally {
    return { taken: this.taken, total: this.rings.length };
  }

  public get isRunning(): boolean {
    return this.taken > 0 && !this.isDone;
  }

  public get isPlayerInArea(): boolean {
    const { x, z } = this.player.position;
    return this.area.containsPoint(this.spot.set(x, z));
  }

  public visitLaunch(): void {
    const { x, z, yaw } = RING_TRIAL.launch;
    this.events.emit('visit', {
      spot: new THREE.Vector3(x, this.heightField.getHeight(x, z), z),
      yaw,
    });
  }

  public markDone(): void {
    this.isDone = true;
    this.taken = this.rings.length;
    for (const ring of this.rings) ring.vanish();
  }

  public restart(): void {
    this.isDone = false;
    this.clear();
  }

  public update(delta: number, preset: DayPreset, wetness: number): void {
    const { player } = this;
    this.time += delta;
    for (const [index, ring] of this.rings.entries()) {
      ring.update(delta, this.time);
      this.presences[index] = ring.presence;
    }
    this.ringMesh.update(this.rings);
    this.updraft.update(this.time, this.presences, preset, wetness);
    const { x, y, z } = player.position;
    this.to.set(x, y + RING_TRIAL.bodyLift, z);
    if (this.isDone) this.tryAbandon();
    else {
      if (player.isGliding && this.wasGliding) this.takePassed();
      if (this.isRunning && !player.isGliding) this.tryLand();
    }
    this.from.copy(this.to);
    this.wasGliding = player.isGliding;
    this.greet();

    this.group.visible =
      this.area.distanceToPoint(this.spot.set(x, z)) < RING_TRIAL.cullDistance;
  }

  public destroy(): void {
    this.ringMesh.destroy();
    this.updraft.destroy();
    this.events.destroy();
    this.group.removeFromParent();
  }

  private setGroup(scene: THREE.Scene): void {
    scene.add(this.group);
  }

  private greet(): void {
    const { launch, greet } = RING_TRIAL;
    const { x, z } = this.player.position;
    const distance = Math.hypot(x - launch.x, z - launch.z);
    if (distance > greet.rearm) this.isGreeted = false;
    if (
      this.isDone ||
      this.isGreeted ||
      distance > greet.near ||
      !this.player.isGrounded
    )
      return;
    this.isGreeted = true;
    this.events.emit('approached', null);
  }

  private takePassed(): void {
    for (const ring of this.rings) {
      if (ring.isTaken || !ring.isPassed(this.from, this.to)) continue;
      ring.isTaken = true;
      this.taken++;
      this.events.emit('taken', this.count);
    }
  }

  private tryLand(): void {
    const { player } = this;
    if (!player.isGrounded && !player.isSwimming && !player.isDowned) return;
    const count = this.count;
    const isOnGoal =
      player.isGrounded &&
      !player.isDowned &&
      this.isAtGoal(RING_TRIAL.goal.below);
    if (count.taken === count.total && isOnGoal) {
      this.isDone = true;
      this.events.emit('completed', null);
      return;
    }
    this.clear();
    this.events.emit('reset', { ...count, isOnGoal });
  }

  private tryAbandon(): void {
    const { player } = this;
    if (!player.isGrounded && !player.isSwimming) return;
    if (player.isDowned || this.isRewardTaken()) return;
    if (this.isAtGoal(RING_TRIAL.goal.fallenBelow)) return;
    this.restart();
    this.events.emit('abandoned', null);
  }

  private isAtGoal(below: number): boolean {
    const { goal } = this;
    const { x, y, z } = this.player.position;
    return (
      Math.hypot(x - goal.x, z - goal.z) <= RING_TRIAL.goal.radius &&
      y >= goal.y - below
    );
  }

  private clear(): void {
    this.taken = 0;
    for (const ring of this.rings) ring.isTaken = false;
  }

  private static findMesh(model: GLTF, name: string): THREE.Mesh {
    const found = model.scene.getObjectByName(name);
    if (found instanceof THREE.Mesh) return found as THREE.Mesh;
    throw new Error(`Ring model has no ${name}`);
  }

  private static courseArea(): THREE.Box2 {
    const { rings, launch, areaMargin } = RING_TRIAL;
    return new THREE.Box2()
      .setFromPoints(
        [...rings, launch].map(({ x, z }) => new THREE.Vector2(x, z)),
      )
      .expandByScalar(areaMargin);
  }
}
