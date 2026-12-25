import * as THREE from 'three';
import { SWORD } from '../../../Config/sword';
import type { SwordClip } from '../../../Types/sword';

interface SwordBone {
  readonly bone: THREE.Object3D;
  readonly base: THREE.Quaternion; // what the mixer left, put back before it runs again
  readonly pose: THREE.Quaternion;
  readonly from: THREE.Quaternion; // the pose a new clip fades in from
  readonly isLeg: boolean;
}

type Tracks = ReadonlyMap<string, THREE.Interpolant>;

interface SwordTracks {
  readonly duration: number;
  readonly turns: Tracks;
  readonly hips: THREE.Interpolant | null;
}

export default class PlayerSword {
  private static readonly UP = new THREE.Vector3(0, 0, -1); // in the hips' parent, which the rig's root turns upright

  private readonly rig: THREE.Object3D;
  private readonly rigRest: THREE.Quaternion;
  private readonly hips: SwordBone;
  private readonly hand: SwordBone;
  private readonly bones: readonly SwordBone[];
  private readonly clips: Map<SwordClip, SwordTracks>;
  private readonly hipsRestInverse: THREE.Quaternion;
  private readonly basePlace: THREE.Vector3;
  private readonly posePlace: THREE.Vector3;
  private readonly fromPlace: THREE.Vector3;
  private readonly target: THREE.Quaternion;
  private readonly turned: THREE.Quaternion;
  private readonly tilt: THREE.Quaternion;
  private readonly tiltAngles: THREE.Euler;
  private clip: SwordClip | null;
  private time: number;
  private fadeTime: number;
  private fadeLeft: number;
  private raise: number; // 0 the body's own clip to 1 the sword clip
  private grip: number; // 0 empty hand to 1 around the sword
  private carry: number; // 0 standing to 1 on the move
  private plant: number; // 0 her legs keep running to 1 the sword clip moves them
  private turn: number;
  private isApplied: boolean;

  public isHeld: boolean;
  public isAttacking: boolean;
  public isTravelling: boolean; // running or airborne, so the legs keep their own clip
  public turnShare: number; // of the clip's hip turn, followed while travelling
  public rate: number; // clip speed, slower while exhausted
  public lean: number;
  public bank: number;

  public constructor(root: THREE.Object3D) {
    const { hips, hand, legs } = SWORD.bones;
    const hipsBone = PlayerSword.find(root, hips);
    const rig = hipsBone.parent;
    if (!rig) throw new Error('Inyo hips have no rig');
    this.rig = rig;
    this.rigRest = rig.quaternion.clone();
    const bones: SwordBone[] = [];
    hipsBone.traverse((bone) => {
      if (!(bone instanceof THREE.Bone)) return;
      bones.push({
        bone,
        base: bone.quaternion.clone(),
        pose: bone.quaternion.clone(),
        from: bone.quaternion.clone(),
        isLeg: legs.some((name) => name === bone.name),
      });
    });
    this.bones = bones;
    this.hips = PlayerSword.pick(bones, hips);
    this.hand = PlayerSword.pick(bones, hand);
    this.clips = new Map();
    this.hipsRestInverse = new THREE.Quaternion()
      .setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2)
      .invert();
    this.basePlace = hipsBone.position.clone();
    this.posePlace = hipsBone.position.clone();
    this.fromPlace = hipsBone.position.clone();
    this.target = new THREE.Quaternion();
    this.turned = new THREE.Quaternion();
    this.tilt = new THREE.Quaternion();
    this.tiltAngles = new THREE.Euler();
    this.clip = null;
    this.time = 0;
    this.fadeTime = 0;
    this.fadeLeft = 0;
    this.raise = 0;
    this.grip = 0;
    this.carry = 0;
    this.plant = 1;
    this.turn = 0;
    this.isApplied = false;
    this.isHeld = false;
    this.isAttacking = false;
    this.isTravelling = false;
    this.turnShare = 0;
    this.rate = 1;
    this.lean = 0;
    this.bank = 0;
  }

  public learn(clips: readonly THREE.AnimationClip[]): void {
    for (const [name, clipName] of Object.entries(SWORD.clips)) {
      const clip = clips.find((candidate) => candidate.name === clipName);
      if (!clip) throw new Error(`Sword clip "${clipName}" is missing`);
      const turns = new Map<string, THREE.Interpolant>();
      let hips: THREE.Interpolant | null = null;
      for (const track of clip.tracks) {
        const [bone, property] = track.name.split('.');
        if (!bone) continue;
        if (track instanceof THREE.QuaternionKeyframeTrack)
          turns.set(bone, track.InterpolantFactoryMethodLinear());
        else if (property === 'position')
          hips = track.InterpolantFactoryMethodLinear();
      }
      this.clips.set(name as SwordClip, {
        duration: clip.duration,
        turns,
        hips,
      });
    }
  }

  public lengthOf(clip: SwordClip): number {
    return this.clips.get(clip)?.duration ?? 0;
  }

  public play(clip: SwordClip, fade: number): void {
    for (const { pose, from } of this.bones) from.copy(pose);
    this.fromPlace.copy(this.posePlace);
    this.clip = clip;
    this.time = 0;
    this.fadeTime = this.raise > 0 ? fade : 0;
    this.fadeLeft = this.fadeTime;
  }

  public restore(): void {
    if (!this.isApplied) return;
    this.isApplied = false;
    for (const { bone, base } of this.bones) bone.quaternion.copy(base);
    this.hips.bone.position.copy(this.basePlace);
    this.rig.quaternion.copy(this.rigRest);
  }

  public apply(delta: number): void {
    this.ease(delta);
    if (this.grip <= 0 && this.raise <= 0) return;
    this.isApplied = true;
    for (const { bone, base } of this.bones) base.copy(bone.quaternion);
    this.basePlace.copy(this.hips.bone.position);
    this.applyGrip();
    if (this.raise <= 0) return;
    this.advance(delta);
    this.applyClip(THREE.MathUtils.smoothstep(this.raise, 0, 1));
    this.applyTilt();
  }

  private ease(delta: number): void {
    const { raiseTime, lowerTime, legsTime, gripTime, turnTime } = SWORD.pose;
    const isUp = this.isAttacking && this.isHeld;
    this.raise = PlayerSword.step(
      this.raise,
      isUp ? 1 : 0,
      delta / (isUp ? raiseTime : lowerTime),
    );
    this.grip = PlayerSword.step(
      this.grip,
      this.isHeld ? 1 : 0,
      delta / gripTime,
    );
    this.carry = PlayerSword.step(
      this.carry,
      this.isTravelling ? 1 : 0,
      delta / legsTime,
    );
    this.plant = PlayerSword.step(
      this.plant,
      this.isTravelling ? 0 : 1,
      delta / legsTime,
    );
    this.turn = PlayerSword.step(this.turn, this.turnShare, delta / turnTime);
  }

  private advance(delta: number): void {
    const { clip } = this;
    const tracks = clip && this.clips.get(clip);
    if (!tracks) return;
    this.time += delta * this.rate;
    if (clip === 'strain') this.time %= tracks.duration;
    const at = Math.min(this.time, tracks.duration);
    this.fadeLeft = Math.max(0, this.fadeLeft - delta);
    const share = this.fadeTime > 0 ? 1 - this.fadeLeft / this.fadeTime : 1;
    for (const { bone, pose, from } of this.bones) {
      const track = tracks.turns.get(bone.name);
      if (!track) continue;
      pose.fromArray(track.evaluate(at) as Float32Array);
      if (share < 1) pose.copy(this.target.copy(from).slerp(pose, share));
    }
    if (!tracks.hips) return;
    this.posePlace.fromArray(tracks.hips.evaluate(at) as Float32Array);
    if (share < 1)
      this.posePlace.lerpVectors(this.fromPlace, this.posePlace, share);
  }

  private applyGrip(): void {
    const hold = this.clips.get('hold');
    const carry = this.clips.get('carry');
    if (!hold || !carry || this.grip <= 0) return;
    const arm: readonly string[] = SWORD.bones.arm;
    for (const { bone } of this.bones) {
      const held = hold.turns.get(bone.name);
      const carried = carry.turns.get(bone.name);
      if (!held || !carried) continue;
      if (arm.includes(bone.name)) {
        this.target.fromArray(carried.evaluate(0) as Float32Array);
        bone.quaternion.slerp(
          this.target,
          this.grip * this.carry * SWORD.pose.loose,
        );
        continue;
      }
      this.target.fromArray(held.evaluate(0) as Float32Array);
      if (bone === this.hand.bone) {
        this.turned.fromArray(carried.evaluate(0) as Float32Array);
        this.target.slerp(this.turned, this.carry);
      }
      bone.quaternion.slerp(this.target, this.grip);
    }
  }

  private applyClip(share: number): void {
    const { hips, plant, basePlace, posePlace } = this;
    const { spine } = SWORD.bones;
    this.faceTravel(hips);
    this.target.slerp(hips.pose, plant);
    hips.bone.quaternion.slerp(this.target, share);
    this.turned.copy(hips.bone.quaternion).invert().multiply(hips.pose);
    const legShare =
      share * (plant + (1 - plant) * this.turn * SWORD.pose.tuck);
    for (const { bone, pose, isLeg } of this.bones) {
      if (bone === hips.bone) continue;
      if (isLeg) bone.quaternion.slerp(pose, legShare);
      else if (bone.name === spine)
        bone.quaternion.slerp(
          this.target.copy(this.turned).multiply(pose),
          share,
        );
      else bone.quaternion.slerp(pose, share);
    }
    const { position } = hips.bone;
    const hop = Math.max(0, basePlace.z - posePlace.z);
    position.copy(basePlace).lerp(posePlace, share * plant);
    position.z -= hop * share * (1 - plant) * this.turn;
  }

  private faceTravel({ bone, pose }: SwordBone): void {
    this.turned.copy(pose).multiply(this.hipsRestInverse);
    const { UP } = PlayerSword;
    const { x, y, z, w } = this.turned;
    const along = x * UP.x + y * UP.y + z * UP.z;
    this.turned.set(UP.x * along, UP.y * along, UP.z * along, w).normalize();
    this.target
      .identity()
      .slerp(this.turned, this.turn)
      .multiply(bone.quaternion);
  }

  private applyTilt(): void {
    const { lean, bank } = this;
    if (lean === 0 && bank === 0) return;
    this.tilt.setFromEuler(this.tiltAngles.set(lean, 0, bank));
    this.rig.quaternion.premultiply(this.tilt);
  }

  private static find(root: THREE.Object3D, name: string): THREE.Object3D {
    const bone = root.getObjectByName(name);
    if (!bone) throw new Error(`Inyo bone "${name}" is missing`);
    return bone;
  }

  private static pick(bones: readonly SwordBone[], name: string): SwordBone {
    const found = bones.find(({ bone }) => bone.name === name);
    if (!found) throw new Error(`Inyo bone "${name}" is missing`);
    return found;
  }

  private static step(value: number, goal: number, most: number): number {
    return value + THREE.MathUtils.clamp(goal - value, -most, most);
  }
}
