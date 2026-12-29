import * as THREE from 'three';
import { ARRIVAL } from '../../../Config/arrival';
import { BOAT } from '../../../Config/boat';
import { WATER } from '../../../Config/water';
import type {
  ArrivalEvents,
  ArrivalKey,
  ArrivalPhase,
  ArrivalSetup,
  ArrivalTake,
  ShotAnchor,
  ShotPoint,
} from '../../../Types/arrival';
import type { BoatCourse } from '../../../Types/boat';
import type { FaceName } from '../../../Types/player';
import type Camera from '../../Core/Camera';
import EventEmitter from '../../Core/EventEmitter';
import type Player from '../../Entities/Player/Player';
import PlayerMap from '../../Entities/Player/PlayerMap';
import { stepToward } from '../../Utils/smoothing';
import { smoothTrack } from '../../Utils/smoothTrack';
import type Boat from '../Boat/Boat';

export default class Arrival {
  private static readonly UP = new THREE.Vector3(0, 1, 0);

  private readonly boat: Boat;
  private readonly player: Player;
  private readonly camera: Camera;
  private readonly route: THREE.CatmullRomCurve3;
  private readonly length: number;
  private readonly course: BoatCourse;
  private readonly beach: THREE.Vector3; // the boat's place on the sand, at water height
  private readonly stand: THREE.Vector3;
  private readonly standYaw: number;
  private readonly at: THREE.Vector3;
  private readonly heading: THREE.Vector3;
  private readonly pose: THREE.Vector3;
  private readonly look: THREE.Vector3;
  private phase: ArrivalPhase;
  private darkness: number;
  private holdLeft: number; // the screen stays black
  private time: number; // into the boat ride
  private heldMap: PlayerMap | null; // null once she has put it away

  public readonly events: EventEmitter<ArrivalEvents>;

  public constructor({ boat, player, camera, mapPicture }: ArrivalSetup) {
    this.boat = boat;
    this.player = player;
    this.camera = camera;
    this.route = new THREE.CatmullRomCurve3(
      ARRIVAL.route.map(([x, z]) => new THREE.Vector3(x, WATER.level, z)),
    );
    this.length = this.route.getLength();
    this.course = { x: 0, z: 0, yaw: 0, speed: 0, isDriving: true };
    const [x, z] = BOAT.position;
    this.beach = new THREE.Vector3(x, WATER.level, z);
    this.stand = player.position.clone();
    this.standYaw = player.facing;
    this.at = new THREE.Vector3();
    this.heading = new THREE.Vector3();
    this.pose = new THREE.Vector3();
    this.look = new THREE.Vector3();
    this.phase = 'waiting';
    this.darkness = 1;
    this.holdLeft = 0;
    this.time = 0;
    this.heldMap = new PlayerMap(player.root, mapPicture);
    player.holdMap(this.heldMap);
    this.events = new EventEmitter();
  }

  public get cover(): number {
    return this.darkness;
  }

  public get isDone(): boolean {
    return this.phase === 'done';
  }

  public get map(): PlayerMap | null {
    return this.heldMap;
  }

  public rehearse(draw: () => void): void {
    if (this.phase !== 'waiting') return;
    this.boat.course = this.course;
    this.sail(0);
    this.course.speed = 0;
    this.course.isDriving = false;
    this.boat.embark();
    for (const take of ARRIVAL.takes)
      for (const { at } of take.keys) {
        this.frame(take, at);
        draw();
      }
    this.film();
    draw();
  }

  public setSail(): void {
    if (this.phase !== 'waiting') return;
    this.phase = 'sailing';
    this.darkness = 0;
    this.boat.course = this.course;
    this.sail(0);
    if (!this.boat.isRiding) this.boat.embark();
    this.boat.takeLever();
    this.player.fade.isOff = true;
  }

  public land(): void {
    if (this.phase === 'waiting') this.goAshore();
    else if (this.phase === 'sailing') this.phase = 'landing';
  }

  public update(delta: number, storyTime: number): void {
    switch (this.phase) {
      case 'waiting':
      case 'done':
        return;
      case 'sailing':
        this.sail(delta * this.pace(storyTime));
        return;
      case 'landing':
        this.sail(delta);
        if (this.darken(delta)) this.goAshore();
        return;
      case 'ashore':
        this.lighten(delta);
        if (this.darkness === 0) this.finish();
        return;
    }
  }

  public destroy(): void {
    this.putMapAway();
    this.events.destroy();
  }

  private darken(delta: number): boolean {
    this.darkness = stepToward(this.darkness, 1, delta / ARRIVAL.fade.out);
    return this.darkness === 1;
  }

  private lighten(delta: number): void {
    this.holdLeft -= delta;
    if (this.holdLeft > 0) return;
    this.darkness = stepToward(this.darkness, 0, delta / ARRIVAL.fade.in);
  }

  private pace(storyTime: number): number {
    const lag = storyTime - this.time;
    return THREE.MathUtils.clamp(1 + lag * ARRIVAL.catchUp, 0.5, 2);
  }

  private goAshore(): void {
    this.phase = 'ashore';
    this.holdLeft = ARRIVAL.fade.hold;
    this.putMapAway();
    this.player.fade.isOff = false;
    this.player.talkFace = null;
    this.boat.moor(this.stand);
    this.player.teleport(this.stand, this.standYaw);
    this.camera.releaseShot(true);
    this.camera.restore({
      ...this.camera.orientation,
      azimuth: this.standYaw + Math.PI,
    });
    this.camera.snap();
    this.events.emit('ashore');
  }

  private finish(): void {
    this.phase = 'done';
    this.events.emit('finished');
  }

  private sail(delta: number): void {
    const { course, route, length } = this;
    const { duration, slowing, rest } = ARRIVAL;
    this.time += delta;
    const left = Math.max(0, duration - this.time);
    const topSpeed = length / (duration - slowing / 2);
    const slowed = Math.min(1, left / slowing);
    const distance =
      topSpeed * (Math.max(0, left - slowing) + (slowing / 2) * slowed ** 2);
    const share = THREE.MathUtils.clamp(1 - distance / length, 0, 1);
    const at = route.getPointAt(share, this.at);
    const heading = route.getTangentAt(share, this.heading);
    course.x = at.x;
    course.z = at.z;
    course.yaw = Math.atan2(heading.x, heading.z);
    course.speed = topSpeed * slowed;
    course.isDriving = left > rest;
    this.lowerMap();
    this.player.talkFace = Arrival.faceAt(this.time);
    this.film();
  }

  private lowerMap(): void {
    const { heldMap, time } = this;
    if (!heldMap) return;
    const { smoothstep } = THREE.MathUtils;
    const { lookDown, lookUp, lower, gone } = ARRIVAL.map;
    heldMap.gaze = smoothstep(time, ...lookDown) - smoothstep(time, ...lookUp);
    heldMap.raise = 1 - smoothstep(time, ...lower);
    if (time > gone) this.putMapAway();
  }

  private putMapAway(): void {
    this.player.holdMap(null);
    this.heldMap?.destroy();
    this.heldMap = null;
  }

  private film(): void {
    const take = ARRIVAL.takes.find(({ until }) => this.time <= until);
    if (take) this.frame(take, this.time);
  }

  private frame({ keys }: ArrivalTake, time: number): void {
    const times = keys.map(({ at }) => at);
    const poses = keys.map((key) => this.place(key));
    const looks = keys.map(({ look, anchor }) => this.fromBoat(look, anchor));
    smoothTrack(times, poses, time, this.pose);
    smoothTrack(times, looks, time, this.look);
    this.sway(time);
    this.camera.holdShot(this.pose, this.look);
  }

  private sway(time: number): void {
    const { move, turn, rate } = ARRIVAL.sway;
    const beat = time * rate;
    const across = Math.sin(beat) + 0.5 * Math.sin(beat * 2.3 + 1);
    const up = Math.sin(beat * 1.4 + 2) + 0.5 * Math.sin(beat * 2.9);
    const reach = this.pose.distanceTo(this.look) * turn;
    this.pose.x += across * move;
    this.pose.y += up * move;
    this.look.x += up * reach;
    this.look.y += across * reach;
  }

  private place({ pose, anchor }: ArrivalKey): THREE.Vector3 {
    if (anchor !== 'beach') return this.fromBoat(pose, anchor);
    return new THREE.Vector3().fromArray(pose).add(this.beach);
  }

  private fromBoat(point: ShotPoint, anchor: ShotAnchor): THREE.Vector3 {
    const out = new THREE.Vector3().fromArray(point);
    if (anchor === 'deck') out.applyAxisAngle(Arrival.UP, this.course.yaw);
    return out.add(this.at);
  }

  private static faceAt(time: number): FaceName {
    return ARRIVAL.faces.find(({ until }) => time < until)?.face ?? 'calm';
  }
}
