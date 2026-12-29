import * as THREE from 'three';
import { BOAT_RIDER } from '../../../Config/boatRider';
import type { BoatRide } from '../../../Types/boat';
import LimbReach from '../../Utils/LimbReach';
import Spring from '../../Utils/Spring';
import type PlayerMap from './PlayerMap';

interface HelmSide {
  readonly side: 1 | -1;
  readonly thigh: THREE.Object3D;
  readonly shin: THREE.Object3D;
  readonly foot: THREE.Object3D;
  readonly arm: THREE.Object3D;
  readonly forearm: THREE.Object3D;
  readonly hand: THREE.Object3D;
  readonly fingers: readonly THREE.Object3D[];
  readonly alongFingers: THREE.Vector3; // in the hand bone, read from the resting hand
  readonly alongThumb: THREE.Vector3;
}

export default class PlayerHelm {
  private static readonly UP = new THREE.Vector3(0, 1, 0);
  private static readonly AHEAD = new THREE.Vector3(0, 0, 1);
  private static readonly ACROSS = new THREE.Vector3(1, 0, 0);
  private static readonly MAX_ACCELERATION = 4;
  private static readonly ACCELERATION_EASE = 8;
  private static readonly REVERSING = -0.3; // she looks behind her below it

  private readonly root: THREE.Object3D;
  private readonly spine: readonly THREE.Object3D[];
  private readonly neck: THREE.Object3D;
  private readonly head: THREE.Object3D;
  private readonly left: HelmSide;
  private readonly right: HelmSide;
  private readonly thumb: readonly THREE.Object3D[];
  private readonly openHand: readonly {
    readonly bone: THREE.Object3D;
    readonly turn: THREE.Quaternion;
  }[];
  private readonly reach: LimbReach;
  private readonly pitch: Spring;
  private readonly roll: Spring;
  private readonly twist: Spring;
  private readonly headYaw: Spring;
  private readonly headPitch: Spring;
  private readonly rod: THREE.Vector3; // along the lever's handle
  private readonly ahead: THREE.Vector3;
  private readonly palm: THREE.Vector3; // from the handle to her hand
  private readonly wrist: THREE.Vector3; // where it belongs with her hand round the rope
  private readonly axis: THREE.Vector3;
  private readonly turn: THREE.Quaternion;
  private readonly rootTurn: THREE.Quaternion;
  private readonly basis: THREE.Matrix4;
  private readonly restBasis: THREE.Matrix4;
  private time: number;
  private lastSpeed: number;
  private acceleration: number;
  private glanceYaw: number;
  private glancePitch: number;
  private glanceLeft: number;
  private isGlancing: boolean;

  public map: PlayerMap | null; // only in the opening story

  public constructor(root: THREE.Object3D) {
    root.updateMatrixWorld(true);
    this.root = root;
    this.spine = [this.find('Spine'), this.find('Spine1'), this.find('Spine2')];
    this.neck = this.find('Neck');
    this.head = this.find('Head');
    this.left = this.findSide('Left', 1);
    this.right = this.findSide('Right', -1);
    this.thumb = this.findFingers('RightHandThumb');
    this.openHand = [...this.right.fingers, ...this.thumb].map((bone) => ({
      bone,
      turn: bone.quaternion.clone(),
    }));
    this.reach = new LimbReach();
    this.pitch = new Spring(55, 9);
    this.roll = new Spring(40, 8);
    this.twist = new Spring(60, 12);
    this.headYaw = new Spring(45, 12);
    this.headPitch = new Spring(45, 12);
    this.rod = new THREE.Vector3();
    this.ahead = new THREE.Vector3();
    this.palm = new THREE.Vector3();
    this.wrist = new THREE.Vector3();
    this.axis = new THREE.Vector3();
    this.turn = new THREE.Quaternion();
    this.rootTurn = new THREE.Quaternion();
    this.basis = new THREE.Matrix4();
    this.restBasis = new THREE.Matrix4();
    this.time = 0;
    this.lastSpeed = 0;
    this.acceleration = 0;
    this.glanceYaw = 0;
    this.glancePitch = 0;
    this.glanceLeft = 2;
    this.isGlancing = false;
    this.map = null;
  }

  public update(ride: BoatRide, delta: number): void {
    const { root, rootTurn } = this;
    const { seatHeight, seatAhead } = BOAT_RIDER;
    this.time += delta;
    rootTurn.copy(ride.group.quaternion);
    root.quaternion.copy(rootTurn);
    ride.seat.getWorldPosition(root.position);
    root.position.add(
      this.axis.set(0, -seatHeight, seatAhead).applyQuaternion(rootTurn),
    );
    root.updateMatrixWorld(true);

    this.placeGrip(ride);
    this.leanBody(ride, delta);
    this.followLever(ride.lever.grip);
    this.placeFeet(ride);
    this.restHand(this.left, 1);
    this.restHand(this.right, 1 - ride.lever.grip);
    this.map?.bow(rootTurn);
    this.holdLever(ride);
    this.map?.hold(rootTurn);
    root.updateMatrixWorld(true);
  }

  private leanBody(ride: BoatRide, delta: number): void {
    const { speed, steer, lever } = ride;
    const { breath } = BOAT_RIDER;
    const { clamp } = THREE.MathUtils;
    const { UP, AHEAD, ACROSS, MAX_ACCELERATION } = PlayerHelm;
    const { time, neck, head } = this;
    const change =
      delta > 0
        ? clamp(
            (speed - this.lastSpeed) / delta,
            -MAX_ACCELERATION,
            MAX_ACCELERATION,
          )
        : 0;
    this.lastSpeed = speed;
    this.acceleration +=
      (change - this.acceleration) *
      (1 - Math.exp(-PlayerHelm.ACCELERATION_EASE * delta));
    const pace = Math.abs(speed);
    const wave = Math.sin(time * breath.rate * Math.PI * 2);
    const sway = Math.sin(time * 0.41) * 0.6 + Math.sin(time * 0.67 + 1) * 0.4;
    const pitch = this.pitch.update(
      0.05 + lever.lean * 0.17 - this.acceleration * 0.022 + pace * 0.004,
      delta,
    );
    const roll = this.roll.update(
      steer * -0.11 * clamp(pace / 2.5, 0.25, 1) + sway * 0.018,
      delta,
    );
    const twist = this.twist.update(
      lever.lean * 0.2 * lever.grip + steer * 0.08,
      delta,
    );
    this.glance(ride, delta);
    const lookYaw = this.headYaw.value;
    const lookPitch = this.headPitch.value;
    const knock = Math.sin(time * 9.2) * 0.003 * Math.min(1, pace / 4);
    for (const [index, bone] of this.spine.entries()) {
      const inhale = index === 2 ? wave * breath.chest : 0;
      this.turnBone(bone, ACROSS, pitch / 3 + knock - inhale);
      this.turnBone(bone, AHEAD, roll / 3);
      this.turnBone(bone, UP, twist / 3 + lookYaw * 0.07);
    }
    this.turnBone(neck, ACROSS, lookPitch * 0.35 - pitch * 0.35);
    this.turnBone(neck, UP, lookYaw * 0.3 - twist * 0.5);
    this.turnBone(neck, AHEAD, -roll * 0.3);
    this.turnBone(
      head,
      ACROSS,
      lookPitch * 0.65 - pitch * 0.45 + wave * breath.head - 0.05,
    );
    this.turnBone(head, UP, lookYaw * 0.55 - twist * 0.5);
    this.turnBone(head, AHEAD, sway * 0.012 - roll * 0.35);
  }

  private glance({ speed, steer, lever }: BoatRide, delta: number): void {
    this.glanceLeft -= delta;
    if (this.glanceLeft < 0) this.pickGlance(Math.abs(speed) < 0.4);
    const isReaching =
      lever.grip > 0.02 && lever.grip < 0.98 && lever.wanted !== 0;
    let yaw =
      this.glanceYaw * (1 - Math.min(1, Math.abs(steer) * 2)) + steer * 0.55;
    let pitch = this.glancePitch;
    if (lever.wanted < 0 || speed < PlayerHelm.REVERSING) {
      yaw = -0.85;
      pitch = 0.05;
    }
    if (isReaching) {
      yaw = -0.4;
      pitch = 0.3;
    }
    const free = this.map ? 0 : 1;
    this.headYaw.update(yaw * free, delta);
    this.headPitch.update(pitch * free, delta);
  }

  private pickGlance(isCalm: boolean): void {
    this.isGlancing = !this.isGlancing;
    if (!this.isGlancing) {
      this.glanceYaw = 0;
      this.glancePitch = 0;
      this.glanceLeft = 1.5 + Math.random() * 2.5;
      return;
    }
    const side = Math.random() < 0.5 ? -1 : 1;
    const width = isCalm
      ? 0.55 + Math.random() * 0.3
      : 0.2 + Math.random() * 0.15;
    this.glanceYaw = side * width;
    this.glancePitch = isCalm && Math.random() < 0.5 ? 0.22 : -0.04;
    this.glanceLeft = 1.1 + Math.random() * 1.4;
  }

  private placeFeet({ seat }: BoatRide): void {
    const { floor, feet, seatAhead } = BOAT_RIDER;
    const at = new THREE.Vector3();
    const target = new THREE.Vector3();
    seat.getWorldPosition(at);
    for (const { side, thigh, shin, foot } of [this.left, this.right]) {
      const stagger = side < 0 ? 0.02 : 0;
      target
        .set(
          side * feet.apart,
          feet.ankle - floor,
          seatAhead + feet.ahead + stagger,
        )
        .applyQuaternion(this.rootTurn)
        .add(at);
      this.reach.bend(thigh, shin, foot, target);
    }
  }

  private restHand(one: HelmSide, share: number): void {
    const { lap } = BOAT_RIDER;
    const { side, thigh, shin, arm, forearm, hand } = one;
    const hip = thigh.getWorldPosition(new THREE.Vector3());
    const knee = shin.getWorldPosition(new THREE.Vector3());
    const along = knee.clone().sub(hip).normalize();
    const up = PlayerHelm.UP.clone().applyQuaternion(this.rootTurn);
    up.addScaledVector(along, -up.dot(along)).normalize();
    const out = new THREE.Vector3()
      .crossVectors(up, along)
      .multiplyScalar(side);
    const fingers = along.clone().applyAxisAngle(up, -side * lap.inward);
    const thumb = new THREE.Vector3()
      .crossVectors(up, fingers)
      .multiplyScalar(-side);
    const wrist = hip
      .lerp(knee, lap.along)
      .addScaledVector(up, lap.up)
      .addScaledVector(out, lap.out)
      .addScaledVector(fingers, -lap.back);
    this.reach.bend(arm, forearm, hand, wrist);
    this.reach.turnTo(hand, this.handTurn(one, fingers, thumb));
    this.curl(one.fingers, up.cross(fingers).normalize(), lap.curl, share);
  }

  private placeGrip({ lever }: BoatRide): void {
    const { grip } = BOAT_RIDER;
    const { rod, ahead, palm, wrist } = this;
    const { handle } = lever;
    handle.updateWorldMatrix(true, false);
    rod.copy(PlayerHelm.UP).transformDirection(handle.matrixWorld);
    ahead.copy(PlayerHelm.AHEAD).applyQuaternion(this.rootTurn);
    ahead
      .addScaledVector(rod, -ahead.dot(rod))
      .normalize()
      .applyAxisAngle(rod, grip.twist);
    palm.crossVectors(rod, ahead).normalize();
    wrist
      .set(grip.in, grip.up, 0)
      .applyMatrix4(handle.matrixWorld)
      .addScaledVector(ahead, -grip.palm)
      .addScaledVector(palm, -grip.side);
  }

  private followLever(grip: number): void {
    if (grip <= 0) return;
    const { arm, forearm, hand } = this.right;
    const base = this.spine[0];
    if (!base) return;
    const share = PlayerHelm.soft(grip);
    const shoulder = arm.getWorldPosition(new THREE.Vector3());
    const elbow = forearm.getWorldPosition(new THREE.Vector3());
    const palm = hand.getWorldPosition(new THREE.Vector3());
    const length = (shoulder.distanceTo(elbow) + elbow.distanceTo(palm)) * 0.97;
    const pivot = base.getWorldPosition(new THREE.Vector3());
    for (let step = 0; step < 4; step++) {
      arm.getWorldPosition(shoulder);
      const way = palm.subVectors(this.wrist, shoulder);
      const missing = way.length() - length;
      if (missing <= 0) return;
      const axis = shoulder.sub(pivot).cross(way);
      if (axis.lengthSq() < 1e-9) return;
      const lift = axis.length() / way.length();
      const angle = Math.min(0.3, missing / lift) * share;
      this.reach.rotate(
        base,
        this.turn.setFromAxisAngle(axis.normalize(), angle),
      );
    }
  }

  private holdLever({ lever }: BoatRide): void {
    const { grip } = BOAT_RIDER;
    const { rod, ahead, palm, right } = this;
    const { arm, forearm, hand } = right;
    const share = PlayerHelm.soft(lever.grip);
    if (share <= 0) return;
    if (share > 0.01)
      for (const { bone, turn } of this.openHand)
        bone.quaternion.slerp(turn, share);
    const target = hand.getWorldPosition(new THREE.Vector3());
    target.lerp(this.wrist, share);
    target.y += Math.sin(Math.PI * share) * 0.05;
    const held = hand.getWorldQuaternion(new THREE.Quaternion());
    this.reach.bend(arm, forearm, hand, target);

    const shoulder = arm.getWorldPosition(new THREE.Vector3());
    const way = hand.getWorldPosition(target).sub(shoulder).normalize();
    const elbow = grip.elbow * (0.25 + 0.75 * lever.pulled) * share;
    this.reach.rotate(arm, this.turn.setFromAxisAngle(way, elbow));
    this.reach.turnTo(
      hand,
      held.slerp(this.handTurn(right, ahead, rod), share),
    );

    const across = new THREE.Vector3().crossVectors(ahead, palm).normalize();
    this.curl(right.fingers, across, grip.curl, share);
    this.closeThumb(share);
  }

  private closeThumb(share: number): void {
    const { rod, ahead, palm, thumb } = this;
    const { thumb: turns } = BOAT_RIDER.grip;
    const over = new THREE.Vector3().crossVectors(rod, palm);
    const down = new THREE.Vector3().crossVectors(rod, ahead);
    const first = over.clone().addScaledVector(down, 0.7).normalize();
    const rest = down.addScaledVector(over, 0.6).normalize();
    for (const [index, bone] of thumb.entries()) {
      const angle = (turns[index] ?? 0) * share;
      this.turn.setFromAxisAngle(index === 0 ? first : rest, angle);
      this.reach.rotate(bone, this.turn);
    }
  }

  private curl(
    fingers: readonly THREE.Object3D[],
    axis: THREE.Vector3,
    turns: readonly number[],
    share: number,
  ): void {
    for (const [index, bone] of fingers.entries())
      this.reach.rotate(
        bone,
        this.turn.setFromAxisAngle(axis, (turns[index] ?? 0) * share),
      );
  }

  private turnBone(
    bone: THREE.Object3D,
    axis: THREE.Vector3,
    angle: number,
  ): void {
    this.axis.copy(axis).applyQuaternion(this.rootTurn);
    this.reach.rotate(bone, this.turn.setFromAxisAngle(this.axis, angle));
  }

  private handTurn(
    { alongFingers, alongThumb }: HelmSide,
    fingers: THREE.Vector3,
    thumb: THREE.Vector3,
  ): THREE.Quaternion {
    const { basis, restBasis, axis } = this;
    axis.crossVectors(fingers, thumb);
    basis.makeBasis(fingers, thumb, axis);
    axis.crossVectors(alongFingers, alongThumb);
    restBasis.makeBasis(alongFingers, alongThumb, axis).transpose();
    return new THREE.Quaternion().setFromRotationMatrix(
      basis.multiply(restBasis),
    );
  }

  private findSide(name: 'Left' | 'Right', side: 1 | -1): HelmSide {
    const hand = this.find(`${name}Hand`);
    const fingers = this.findFingers(`${name}HandIndex`);
    const wrist = hand.getWorldPosition(new THREE.Vector3());
    const rest = hand.getWorldQuaternion(new THREE.Quaternion()).invert();
    const alongFingers = new THREE.Vector3();
    fingers[0]?.getWorldPosition(alongFingers);
    alongFingers.sub(wrist).normalize();
    const alongThumb = new THREE.Vector3();
    this.find(`${name}HandThumb2`).getWorldPosition(alongThumb).sub(wrist);
    alongThumb
      .addScaledVector(alongFingers, -alongThumb.dot(alongFingers))
      .normalize();
    return {
      side,
      thigh: this.find(`${name}UpLeg`),
      shin: this.find(`${name}Leg`),
      foot: this.find(`${name}Foot`),
      arm: this.find(`${name}Arm`),
      forearm: this.find(`${name}ForeArm`),
      hand,
      fingers,
      alongFingers: alongFingers.applyQuaternion(rest),
      alongThumb: alongThumb.applyQuaternion(rest),
    };
  }

  private findFingers(name: string): THREE.Object3D[] {
    return [1, 2, 3].map((joint) => this.find(`${name}${String(joint)}`));
  }

  private find(name: string): THREE.Object3D {
    const bone = this.root.getObjectByName(`mixamorig${name}`);
    if (!bone) throw new Error(`Inyo bone "${name}" is missing`);
    return bone;
  }

  private static soft(share: number): number {
    return share * share * (3 - 2 * share);
  }
}
