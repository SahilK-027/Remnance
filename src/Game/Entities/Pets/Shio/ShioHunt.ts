import * as THREE from 'three';
import { SHIO } from '../../../../Config/shio';
import { WATER } from '../../../../Config/water';
import type {
  InyoSense,
  ShioHuntPhase,
  ShioSlope,
} from '../../../../Types/shio';
import type HuntMark from '../../Animals/HuntMark';
import type Koi from '../../Koi/Koi';
import type ShioMotion from './ShioMotion';
import type ShioRig from './ShioRig';

interface DroppedKoi {
  readonly index: number;
  readonly x: number;
  readonly z: number;
}

export default class ShioHunt {
  private static readonly DROP_REACH = 0.35; // m past the drop distance that still counts as there
  private static readonly ON_LAND = 0.05; // m, ground this far under the water level still takes a dropped koi on land
  private static readonly SURFACED = 0.01; // m of dive left that counts as up
  private static readonly SURFACE_RATE = 0.5;

  private readonly koi: Koi;
  private readonly motion: ShioMotion;
  private readonly rig: ShioRig;
  private readonly mark: HuntMark;
  private readonly koiPosition: THREE.Vector3;
  private readonly mouthPosition: THREE.Vector3;
  private target: number; // koi index R would send him after, -1 for none
  private index: number;
  private carrying: number; // koi index in his mouth, -1 for none
  private dropped: DroppedKoi | null; // koi he put down, until it is collected
  private scanIn: number;
  private time: number;
  private clock: number;

  public phase: ShioHuntPhase | null;

  public constructor(
    koi: Koi,
    motion: ShioMotion,
    rig: ShioRig,
    mark: HuntMark,
  ) {
    this.koi = koi;
    this.motion = motion;
    this.rig = rig;
    this.mark = mark;
    this.koiPosition = new THREE.Vector3();
    this.mouthPosition = new THREE.Vector3();
    this.target = -1;
    this.index = -1;
    this.carrying = -1;
    this.dropped = null;
    this.scanIn = 0;
    this.time = 0;
    this.clock = 0;
    this.phase = null;
  }

  public get hasOffer(): boolean {
    return !this.phase && this.target >= 0;
  }

  public get slope(): ShioSlope {
    if (this.phase === 'chase') return SHIO.hunt.dive;
    if (this.phase) return SHIO.hunt.rise;
    return SHIO.dive;
  }

  public scan(
    delta: number,
    inyo: Readonly<InyoSense>,
    isOffered: boolean,
    range: number,
  ): void {
    if (this.phase) return;
    this.scanIn -= delta;
    if (this.scanIn > 0) return;
    this.scanIn = SHIO.hunt.scanEvery;
    this.target = isOffered ? this.nearestKoi(inyo.x, inyo.z, range) : -1;
  }

  public markNearest(x: number, z: number): void {
    if (!this.phase) this.target = this.nearestKoi(x, z, SHIO.hunt.range);
  }

  public showMark(delta: number): void {
    const isChasing = this.phase === 'chase';
    const index = isChasing ? this.index : this.target;
    const koi = this.koiPosition;
    this.mark.update(delta);
    if (
      (this.phase && !isChasing) ||
      index < 0 ||
      !this.koi.livePosition(index, koi)
    ) {
      this.mark.hide();
      return;
    }
    this.mark.show(koi.x, WATER.level, koi.z, SHIO.hunt.markLift, isChasing);
  }

  public hideMark(): void {
    this.mark.hide();
  }

  public toggle(): 'started' | 'ended' | null {
    if (this.phase === 'bring') return null;
    if (this.phase) {
      this.end();
      return 'ended';
    }
    if (this.target < 0) return null;
    this.index = this.target;
    this.phase = 'chase';
    this.time = 0;
    return 'started';
  }

  public update(delta: number, inyo: Readonly<InyoSense>): number {
    this.time += delta;
    const body = this.motion.body;
    const config = SHIO.hunt;
    if (this.phase === 'surface') {
      body.diveWanted = 0;
      this.motion.brake();
      this.rig.gait('swim', body.speed, delta, ShioHunt.SURFACE_RATE);
      if (body.diveDepth <= ShioHunt.SURFACED) this.end();
      return 0;
    }
    if (this.phase === 'bring') return this.bring(delta, inyo);
    const koi = this.koiPosition;
    if (!this.koi.livePosition(this.index, koi) || this.time > config.giveUp) {
      this.phase = 'surface';
      return 0;
    }
    if (!body.isInWater) {
      body.diveWanted = 0;
      this.motion.chase(
        koi.x,
        koi.z,
        Math.max(config.speed, inyo.speed),
        delta,
        Number.POSITIVE_INFINITY,
      );
      this.rig.gait('run', body.speed, delta);
      return 0;
    }
    body.diveWanted = THREE.MathUtils.clamp(
      WATER.level - SHIO.surfaceSink - koi.y,
      config.minDepth,
      config.maxDepth,
    );
    this.motion.chase(
      koi.x,
      koi.z,
      config.speed,
      delta,
      Number.POSITIVE_INFINITY,
    );
    this.rig.gait('dive', body.speed, delta);
    if (
      this.mouth().distanceTo(koi) < config.catchDistance &&
      this.koi.grabFish(this.index)
    ) {
      this.carrying = this.index;
      this.phase = 'bring';
      this.time = 0;
    }
    return 0;
  }

  public poseCarried(delta: number): void {
    this.clock += delta;
    if (this.carrying < 0) return;
    this.rig.holder.updateMatrixWorld(true);
    const { rate, roll, yaw } = SHIO.hunt.wriggle;
    const wriggle = Math.sin(this.clock * rate) * roll;
    this.koi.setCarriedPose(
      this.carrying,
      this.mouth(),
      this.motion.body.yaw + Math.PI / 2 + wriggle * yaw,
      wriggle,
    );
  }

  public keepOff(delta: number): void {
    const dropped = this.dropped;
    if (!dropped) return;
    if (!this.koi.isCollectable(dropped.index)) {
      this.dropped = null;
      return;
    }
    this.motion.keepOff(dropped.x, dropped.z, delta);
  }

  public end(): void {
    this.drop();
    this.phase = null;
    this.target = -1;
    this.motion.body.diveWanted = 0;
  }

  private nearestKoi(x: number, z: number, radius: number): number {
    const { nav } = this.motion;
    return this.koi.nearestLive(x, z, radius, (koiX, koiZ) =>
      nav.isOpen(koiX, koiZ),
    );
  }

  private bring(delta: number, inyo: Readonly<InyoSense>): number {
    const body = this.motion.body;
    const config = SHIO.hunt;
    body.diveWanted = 0;
    const distance = Math.hypot(inyo.x - body.x, inyo.z - body.z);
    if (
      distance < config.dropDistance + ShioHunt.DROP_REACH ||
      this.time > config.bringGiveUp
    ) {
      this.drop();
      this.phase = null;
      this.target = -1;
      this.rig.play('idle', true, 0.2);
      return config.after;
    }
    const share = config.dropDistance / Math.max(distance, 1e-3);
    this.motion.chase(
      inyo.x + (body.x - inyo.x) * share,
      inyo.z + (body.z - inyo.z) * share,
      Math.max(config.speed, inyo.speed * config.bringPace),
      delta,
    );
    this.rig.gait(body.isInWater ? 'swim' : 'run', body.speed, delta);
    return 0;
  }

  private drop(): void {
    if (this.carrying < 0) return;
    const mouth = this.mouth();
    const ground = WATER.level - this.motion.depth(mouth.x, mouth.z);
    mouth.y = Math.max(mouth.y, ground);
    this.koi.setCarriedPose(
      this.carrying,
      mouth,
      this.motion.body.yaw + Math.PI / 2,
      0,
    );
    this.koi.dropFish(
      this.carrying,
      ground > WATER.level - ShioHunt.ON_LAND ? ground : Number.NaN,
    );
    this.dropped = { index: this.carrying, x: mouth.x, z: mouth.z };
    this.carrying = -1;
  }

  private mouth(): THREE.Vector3 {
    const { forward, down } = SHIO.hunt.mouth;
    const yaw = this.motion.body.yaw;
    const out = this.rig.head.getWorldPosition(this.mouthPosition);
    out.x += Math.sin(yaw) * forward;
    out.z += Math.cos(yaw) * forward;
    out.y -= down;
    return out;
  }
}
