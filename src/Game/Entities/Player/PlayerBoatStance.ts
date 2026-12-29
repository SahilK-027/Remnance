import * as THREE from 'three';
import { ARCHERY } from '../../../Config/archery';
import { BOAT_ARCHER, BOAT_RIDER } from '../../../Config/boatRider';
import type { BoatRide } from '../../../Types/boat';
import type { PlayerClip } from '../../../Types/player';
import { shortestAngle } from '../../Utils/angle';
import BonePose from '../../Utils/BonePose';
import LimbReach from '../../Utils/LimbReach';
import type PlayerAnimation from './PlayerAnimation';
import PlayerHelm from './PlayerHelm';
import type PlayerMap from './PlayerMap';

interface FootSpot {
  side: number; // from the boat's middle line, left is positive
  ahead: number;
  yaw: number; // off the bow
}

interface BoatFoot {
  readonly thigh: THREE.Object3D;
  readonly shin: THREE.Object3D;
  readonly foot: THREE.Object3D;
  readonly toe: THREE.Object3D;
  readonly at: FootSpot;
  readonly from: FootSpot;
  readonly wanted: FootSpot;
  readonly seated: FootSpot;
  readonly toes: THREE.Vector3; // way the boot points, in the boat
  ankle: number; // above the boards in the standing clip
  step: number; // 1 while it stands
}

export default class PlayerBoatStance {
  private static readonly UP = new THREE.Vector3(0, 1, 0);
  private static readonly BEND_EASE = 12;
  private static readonly CALM_EASE = 6; // how fast she turns without aiming
  private static readonly HAND_FREE = 0.35; // grip on the lever below which she can get up
  private static readonly SETTLED = 0.98;
  private static readonly STANDS_FROM = 0.55; // share of the way up when her feet leave their seated spots
  private static readonly STEP_FROM = 0.07; // a foot may be off this far before it steps
  private static readonly TWIST_FROM = 0.45;
  private static readonly MAX_ANKLE_TURN = 0.9;

  private readonly root: THREE.Object3D;
  private readonly helm: PlayerHelm;
  private readonly clipPose: BonePose; // what the mixer left, put back before it runs again
  private readonly seatPose: BonePose; // the sitting clip as she got up
  private readonly satPose: BonePose; // the same with the helm's changes
  private readonly spine: readonly THREE.Object3D[];
  private readonly feet: readonly [BoatFoot, BoatFoot];
  private readonly reach: LimbReach;
  private readonly boatPosition: THREE.Vector3;
  private readonly boatTurn: THREE.Quaternion;
  private readonly boatInverse: THREE.Quaternion;
  private readonly satAt: THREE.Vector3;
  private readonly satTurn: THREE.Quaternion;
  private readonly stoodAt: THREE.Vector3;
  private readonly stoodTurn: THREE.Quaternion;
  private readonly point: THREE.Vector3;
  private readonly turn: THREE.Quaternion;
  private readonly euler: THREE.Euler;
  private boatYaw: number;
  private seatTime: number; // into the sitting clip as she got up
  private rise: number; // 0 seated to 1 standing
  private bend: number;
  private isPlanted: boolean; // her feet took over from their seated spots
  private aimYaw: number;
  private aimPitch: number;

  public yaw: number;

  public constructor(root: THREE.Object3D) {
    this.root = root;
    this.helm = new PlayerHelm(root);
    this.clipPose = new BonePose(root);
    this.seatPose = new BonePose(root);
    this.satPose = new BonePose(root);
    this.spine = ARCHERY.bones.spine.map((name) => this.find(name));
    this.feet = [this.createFoot('Left'), this.createFoot('Right')];
    this.reach = new LimbReach();
    this.boatPosition = new THREE.Vector3();
    this.boatTurn = new THREE.Quaternion();
    this.boatInverse = new THREE.Quaternion();
    this.satAt = new THREE.Vector3();
    this.satTurn = new THREE.Quaternion();
    this.stoodAt = new THREE.Vector3();
    this.stoodTurn = new THREE.Quaternion();
    this.point = new THREE.Vector3();
    this.turn = new THREE.Quaternion();
    this.euler = new THREE.Euler(0, 0, 0, 'YXZ');
    this.boatYaw = 0;
    this.seatTime = 0;
    this.rise = 0;
    this.bend = 0;
    this.isPlanted = false;
    this.aimYaw = 0;
    this.aimPitch = 0;
    this.yaw = 0;
  }

  public get isSeated(): boolean {
    return this.rise === 0;
  }

  public get isStanding(): boolean {
    return this.rise === 1;
  }

  public get isBowInHand(): boolean {
    return this.rise > BOAT_ARCHER.holdBowFrom;
  }

  public enter(animation: PlayerAnimation, boatYaw: number): void {
    this.rise = 0;
    this.bend = 0;
    this.boatYaw = boatYaw;
    this.yaw = boatYaw;
    this.aimYaw = boatYaw;
    this.aimPitch = 0;
    this.clipPose.save();
    animation.play('sittingIdle');
  }

  public leave(): void {
    this.clipPose.load();
    this.rise = 0;
  }

  public holdMap(map: PlayerMap | null): void {
    this.helm.map = map;
  }

  public aimAt(yaw: number, pitch: number): void {
    this.aimYaw = yaw + BOAT_ARCHER.aimYaw;
    this.aimPitch = pitch + BOAT_ARCHER.aimPitch;
  }

  public update(
    ride: BoatRide,
    animation: PlayerAnimation,
    delta: number,
    isBowOut: boolean,
    isAiming: boolean,
  ): void {
    const { clipPose, boatTurn } = this;
    this.boatPosition.copy(ride.group.position);
    boatTurn.copy(ride.group.quaternion);
    this.boatInverse.copy(boatTurn).invert();
    const boatYaw = ride.group.rotation.y;
    this.yaw += shortestAngle(this.boatYaw, boatYaw);
    this.boatYaw = boatYaw;

    clipPose.load();
    this.stepRise(ride, animation, delta, isBowOut);
    if (this.rise > 0) this.pickClip(animation, isAiming);
    animation.update(delta);
    clipPose.save();
    if (this.rise === 0) {
      this.yaw = boatYaw;
      this.helm.update(ride, delta);
      return;
    }
    const isEngaged = isAiming || animation.current === 'arrowRecoil';
    this.turnBody(delta, isBowOut, isEngaged);
    this.blend(ride, delta);
    this.bendSpine(delta, isEngaged);
    this.placeFeet(delta, isBowOut);
    this.root.updateMatrixWorld(true);
  }

  private stepRise(
    { lever }: BoatRide,
    animation: PlayerAnimation,
    delta: number,
    isBowOut: boolean,
  ): void {
    const change = delta / BOAT_ARCHER.riseTime;
    const wasSeated = this.rise === 0;
    const isFacingBow =
      Math.abs(shortestAngle(this.yaw, this.boatYaw)) < BOAT_ARCHER.sitWithin;
    const canSit = isFacingBow && animation.current === 'arrowIdle';
    if (isBowOut) {
      if (lever.grip < PlayerBoatStance.HAND_FREE)
        this.rise = Math.min(1, this.rise + change);
    } else if (canSit || this.rise < PlayerBoatStance.SETTLED)
      this.rise = Math.max(0, this.rise - change);
    if (wasSeated && this.rise > 0) {
      this.seatPose.save();
      this.seatTime = animation.time;
      this.bend = 0;
      this.isPlanted = false;
      animation.play('arrowIdle', 0);
    } else if (!wasSeated && this.rise === 0)
      animation.playAt('sittingIdle', this.seatTime);
  }

  private pickClip(animation: PlayerAnimation, isAiming: boolean): void {
    const { current } = animation;
    if (current === 'arrowDraw' || current === 'arrowRecoil') return;
    const next: PlayerClip = isAiming ? 'arrowAimIdle' : 'arrowIdle';
    animation.play(next);
  }

  private turnBody(delta: number, isBowOut: boolean, isEngaged: boolean): void {
    const { turnEase, turnRate, lookBeyond } = BOAT_ARCHER;
    const isLookingAway =
      Math.abs(shortestAngle(this.yaw, this.aimYaw)) > lookBeyond;
    let wanted = isEngaged || isLookingAway ? this.aimYaw : this.yaw;
    if (!isBowOut) wanted = this.boatYaw;
    const rate = isEngaged ? turnEase : PlayerBoatStance.CALM_EASE;
    const most = turnRate * delta;
    const turn =
      shortestAngle(this.yaw, wanted) * (1 - Math.exp(-rate * delta));
    this.yaw += THREE.MathUtils.clamp(turn, -most, most);
  }

  private blend(ride: BoatRide, delta: number): void {
    const { root, satAt, satTurn, stoodAt, stoodTurn, clipPose, satPose } =
      this;
    const { floor, ahead } = BOAT_ARCHER;
    this.seatPose.load();
    this.helm.update(ride, delta);
    satPose.save();
    satAt.copy(root.position);
    satTurn.copy(root.quaternion);
    for (const foot of this.feet) {
      this.toBoat(foot.foot.getWorldPosition(this.point));
      foot.seated.side = this.point.x;
      foot.seated.ahead = this.point.z;
    }
    if (!this.isPlanted) this.plantSeated();

    clipPose.load();
    this.inBoat(stoodAt, 0, floor, ahead);
    stoodTurn.setFromAxisAngle(PlayerBoatStance.UP, this.yaw);
    root.position.copy(stoodAt);
    root.quaternion.copy(stoodTurn);
    root.updateMatrixWorld(true);
    for (const foot of this.feet) this.readStanding(foot);

    const share = PlayerBoatStance.soft(this.rise);
    satPose.loadTowards(clipPose, share);
    root.position.lerpVectors(satAt, stoodAt, share);
    root.quaternion.slerpQuaternions(satTurn, stoodTurn, share);
    root.updateMatrixWorld(true);
  }

  private readStanding(foot: BoatFoot): void {
    const { point } = this;
    foot.foot.getWorldPosition(point);
    foot.ankle = point.y - this.stoodAt.y;
    this.toBoat(point);
    foot.wanted.side = point.x;
    foot.wanted.ahead = point.z;
    foot.toe.getWorldPosition(foot.toes);
    this.toBoat(foot.toes).sub(point).setY(0).normalize();
  }

  private bendSpine(delta: number, isEngaged: boolean): void {
    const { aimBendMaxAngle: most } = ARCHERY.params;
    const { bend, lean } = BOAT_ARCHER;
    const wanted = isEngaged
      ? THREE.MathUtils.clamp(this.aimPitch * bend, -most, most)
      : 0;
    this.bend +=
      (wanted - this.bend) *
      (1 - Math.exp(-PlayerBoatStance.BEND_EASE * delta));
    const fold = Math.sin(Math.PI * PlayerBoatStance.soft(this.rise)) * lean;
    const last = this.spine.length - 1;
    for (const [index, bone] of this.spine.entries()) {
      const folded = fold * (index === last ? -0.6 : 1);
      this.point.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
      this.turn.setFromAxisAngle(
        this.point,
        (folded - this.bend) / this.spine.length,
      );
      this.reach.rotate(bone, this.turn);
    }
  }

  private placeFeet(delta: number, isBowOut: boolean): void {
    const facing = this.euler.setFromQuaternion(this.root.quaternion).y;
    const yaw = shortestAngle(this.boatYaw, facing);
    const { STANDS_FROM, SETTLED } = PlayerBoatStance;
    const isTurnedAway = Math.abs(yaw) > BOAT_ARCHER.sitWithin;
    const isOnFeet = isBowOut
      ? this.rise > STANDS_FROM
      : isTurnedAway && this.rise > SETTLED;
    for (const { wanted, seated } of this.feet) {
      if (!isOnFeet) Object.assign(wanted, seated);
      wanted.yaw = isOnFeet ? yaw : 0;
    }
    if (isOnFeet) this.keepOnBoards(yaw);
    const [left, right] = this.feet;
    this.stepFoot(left, right, delta);
    this.stepFoot(right, left, delta);
    for (const foot of this.feet) this.plant(foot, yaw);
  }

  private keepOnBoards(yaw: number): void {
    const { room, boot, ahead: middle } = BOAT_ARCHER;
    const { lerp, clamp } = THREE.MathUtils;
    const [left, right] = this.feet;
    const side = (left.wanted.side + right.wanted.side) / 2;
    const ahead = (left.wanted.ahead + right.wanted.ahead) / 2;
    const sin = Math.sin(yaw);
    const cross = sin * sin;
    for (const { wanted, toes } of this.feet) {
      const own = wanted === left.wanted ? -1 : 1;
      const reach = clamp(wanted.ahead - ahead, -room.ahead, room.ahead);
      wanted.side = lerp(wanted.side - side, 0, cross);
      wanted.ahead =
        middle + lerp(reach, own * Math.sign(sin) * room.apart, cross);
      const toe = toes.x * boot.toe;
      const heel = -toes.x * boot.heel;
      const tip = wanted.ahead + toes.z * boot.toe;
      const here = PlayerBoatStance.boardsAt(wanted.ahead) - boot.half;
      const there = PlayerBoatStance.boardsAt(tip) - boot.half * 0.7;
      wanted.side = clamp(
        wanted.side,
        Math.max(-here, -there - toe, -here - heel),
        Math.min(here, there - toe, here - heel),
      );
    }
  }

  private stepFoot(foot: BoatFoot, other: BoatFoot, delta: number): void {
    const { at, from, wanted } = foot;
    const { STEP_FROM, TWIST_FROM } = PlayerBoatStance;
    const miss = PlayerBoatStance.gap(at, wanted);
    const twist = Math.abs(shortestAngle(at.yaw, wanted.yaw));
    const rival =
      PlayerBoatStance.gap(other.at, other.wanted) +
      Math.abs(shortestAngle(other.at.yaw, other.wanted.yaw)) * 0.2;
    const isDue = miss > STEP_FROM || twist > TWIST_FROM;
    const isTurn = other.step < 1 || miss + twist * 0.2 >= rival;
    if (foot.step >= 1 && other.step >= 0.75 && isDue && isTurn) {
      foot.step = 0;
      Object.assign(from, at);
    }
    if (foot.step >= 1) return;
    foot.step = Math.min(1, foot.step + delta / BOAT_ARCHER.step.time);
    const share = PlayerBoatStance.soft(foot.step);
    at.side = THREE.MathUtils.lerp(from.side, wanted.side, share);
    at.ahead = THREE.MathUtils.lerp(from.ahead, wanted.ahead, share);
    at.yaw = from.yaw + shortestAngle(from.yaw, wanted.yaw) * share;
  }

  private plant(foot: BoatFoot, yaw: number): void {
    const { floor, step } = BOAT_ARCHER;
    const { MAX_ANKLE_TURN, UP } = PlayerBoatStance;
    const { at } = foot;
    const lift = foot.step < 1 ? Math.sin(Math.PI * foot.step) * step.lift : 0;
    const ankle = THREE.MathUtils.lerp(
      BOAT_RIDER.feet.ankle,
      foot.ankle,
      PlayerBoatStance.soft(this.rise),
    );
    this.inBoat(this.point, at.side, floor + ankle + lift, at.ahead);
    this.reach.bend(foot.thigh, foot.shin, foot.foot, this.point);
    const turn = THREE.MathUtils.clamp(
      shortestAngle(yaw, at.yaw),
      -MAX_ANKLE_TURN,
      MAX_ANKLE_TURN,
    );
    this.reach.rotate(foot.foot, this.turn.setFromAxisAngle(UP, turn));
  }

  private plantSeated(): void {
    this.isPlanted = true;
    for (const foot of this.feet) {
      Object.assign(foot.at, foot.seated);
      foot.step = 1;
    }
  }

  private inBoat(
    out: THREE.Vector3,
    side: number,
    up: number,
    ahead: number,
  ): THREE.Vector3 {
    return out
      .set(side, up, ahead)
      .applyQuaternion(this.boatTurn)
      .add(this.boatPosition);
  }

  private toBoat(point: THREE.Vector3): THREE.Vector3 {
    return point.sub(this.boatPosition).applyQuaternion(this.boatInverse);
  }

  private createFoot(name: 'Left' | 'Right'): BoatFoot {
    return {
      thigh: this.find(`mixamorig${name}UpLeg`),
      shin: this.find(`mixamorig${name}Leg`),
      foot: this.find(`mixamorig${name}Foot`),
      toe: this.find(`mixamorig${name}ToeBase`),
      at: { side: 0, ahead: 0, yaw: 0 },
      from: { side: 0, ahead: 0, yaw: 0 },
      wanted: { side: 0, ahead: 0, yaw: 0 },
      seated: { side: 0, ahead: 0, yaw: 0 },
      toes: new THREE.Vector3(),
      ankle: BOAT_RIDER.feet.ankle,
      step: 1,
    };
  }

  private find(name: string): THREE.Object3D {
    const bone = this.root.getObjectByName(name);
    if (!bone) throw new Error(`Inyo bone "${name}" is missing`);
    return bone;
  }

  private static gap(from: FootSpot, to: FootSpot): number {
    return Math.hypot(to.side - from.side, to.ahead - from.ahead);
  }

  private static soft(share: number): number {
    return share * share * (3 - 2 * share);
  }

  private static boardsAt(ahead: number): number {
    const { boards, narrowest } = BOAT_ARCHER;
    const index = boards.findIndex(([along]) => ahead <= along);
    const to = boards[index];
    if (!to) return narrowest;
    const from = boards[index - 1] ?? to;
    const span = to[0] - from[0] || 1;
    const share = THREE.MathUtils.clamp((ahead - from[0]) / span, 0, 1);
    return THREE.MathUtils.lerp(from[1], to[1], share);
  }
}
