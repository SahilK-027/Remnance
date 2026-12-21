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
  private readonly goal: THREE.Vector3; // the spire's top
  private readonly rings: TrialRing[];
  private readonly ringMesh: RingMesh; // every ring in one instanced draw
  private readonly updraft: RingUpdraft;
  private readonly presences: number[]; // per ring, for the updraft
  private readonly area: THREE.Box2; // x, z of the whole course
  private readonly from: THREE.Vector3; // her body last frame
  private readonly to: THREE.Vector3;
  private readonly spot: THREE.Vector2;
  private time: number; // s
  private taken: number;
  private wasGliding: boolean;
  private isGreeted: boolean; // the rules were shown on this visit to the start

  public readonly group: THREE.Group;
  public readonly events: EventEmitter<RingTrialEvents>;
  public isDone: boolean; // every ring taken in one flight, at least once

  public constructor({
    scene,
    player,
    heightField,
    model,
    goal,
  }: RingTrialSetup) {
    this.player = player;
    this.goal = goal;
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
    return this.taken > 0;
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
    if (!this.isDone) {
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
    const isOnGoal = this.isOnGoal();
    if (count.taken === count.total && isOnGoal) {
      this.isDone = true;
      this.events.emit('completed', null);
      return;
    }
    this.clear();
    this.events.emit('reset', { ...count, isOnGoal });
  }

  private isOnGoal(): boolean {
    const { player, goal } = this;
    if (!player.isGrounded || player.isDowned) return false;
    const { x, y, z } = player.position;
    const { radius, below } = RING_TRIAL.goal;
    return Math.hypot(x - goal.x, z - goal.z) <= radius && y >= goal.y - below;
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
