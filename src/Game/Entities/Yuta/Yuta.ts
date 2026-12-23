import * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { YUTA } from '../../../Config/yuta';
import type { CampPlace, YutaClip, YutaState } from '../../../Types/yuta';
import { disposeModel } from '../../Utils/disposeModel';

export default class Yuta {
  private static readonly ONCE: readonly YutaClip[] = [
    'Rise',
    'SitDown',
    'Greet',
    'Talk',
    'Show',
    'Thanks',
    'Think',
    'Nod',
    'Tell',
    'Surprise',
    'Shrug',
  ];

  private static readonly LOOKS_AWAY: readonly YutaClip[] = [
    'Show',
    'Thanks',
    'Think',
    'Tell',
  ];

  private readonly mixer: THREE.AnimationMixer;
  private readonly actions: Map<YutaClip, THREE.AnimationAction>;
  private readonly head: THREE.Object3D;
  private readonly chest: THREE.Object3D;
  private readonly headClip: THREE.Quaternion; // the clip's own pose, put back before it plays on
  private readonly chestClip: THREE.Quaternion;
  private readonly turn: THREE.Quaternion;
  private readonly parentTurn: THREE.Quaternion;
  private readonly nod: THREE.Quaternion;
  private readonly side: THREE.Vector3; // points to his left
  private current: YutaClip;
  private state: YutaState;
  private lookYaw: number;
  private lookPitch: number;
  private readonly materials: THREE.Material[];
  private opacity: number;
  private isVanishing: boolean;

  public readonly place: CampPlace;
  public readonly root: THREE.Group;
  public isTalking: boolean;

  public constructor(camp: THREE.Object3D, model: GLTF, place: CampPlace) {
    this.place = place;
    this.root = new THREE.Group();
    this.root.name = 'Yuta';
    this.mixer = new THREE.AnimationMixer(model.scene);
    this.actions = new Map();
    this.head = Yuta.bone(model.scene, 'head');
    this.chest = Yuta.bone(model.scene, 'chest');
    this.headClip = this.head.quaternion.clone();
    this.chestClip = this.chest.quaternion.clone();
    this.turn = new THREE.Quaternion();
    this.parentTurn = new THREE.Quaternion();
    this.nod = new THREE.Quaternion();
    this.side = new THREE.Vector3(Math.cos(place.yaw), 0, -Math.sin(place.yaw));
    this.current = 'Sit';
    this.state = 'sitting';
    this.lookYaw = 0;
    this.lookPitch = 0;
    this.materials = [];
    this.opacity = 1;
    this.isVanishing = false;
    this.isTalking = false;

    this.setModel(model.scene);
    this.setActions(model.animations);
    camp.add(this.root);
  }

  public get isGone(): boolean {
    return this.isVanishing && (this.opacity === 0 || !this.root.visible);
  }

  public vanish(): void {
    if (this.isVanishing) return;
    this.isVanishing = true;
    for (const material of this.materials) material.transparent = true;
  }

  public canTalk(feet: THREE.Vector3): boolean {
    if (this.isTalking || this.isVanishing) return false;
    return this.distanceTo(feet) < YUTA.talkWithin;
  }

  public stand(): void {
    this.state = 'standing';
    this.play('Idle', 0);
  }

  public play(clip: YutaClip, fade: number = YUTA.fade): void {
    const next = this.actions.get(clip);
    if (!next) return;
    if (clip === this.current && next.isRunning()) return;
    const last = this.actions.get(this.current);
    this.current = clip;
    if (last === next) {
      next.reset().play();
      return;
    }
    if (fade > 0) {
      last?.fadeOut(fade);
      next.reset().fadeIn(fade).play();
    } else {
      this.mixer.stopAllAction();
      next.reset().play();
    }
  }

  public update(delta: number, inyo: THREE.Vector3): void {
    const distance = this.distanceTo(inyo);
    this.root.visible = distance < YUTA.shownWithin;
    if (!this.root.visible) return;
    if (this.isVanishing) this.fadeAway(delta);
    if (!this.isTalking) this.notice(distance);
    this.head.quaternion.copy(this.headClip);
    this.chest.quaternion.copy(this.chestClip);
    this.mixer.update(delta);
    this.headClip.copy(this.head.quaternion);
    this.chestClip.copy(this.chest.quaternion);
    this.lookAt(delta, inyo, distance);
  }

  public destroy(): void {
    this.mixer.removeEventListener('finished', this.onFinished);
    this.mixer.stopAllAction();
    disposeModel(this.root);
    this.root.removeFromParent();
  }

  private distanceTo(feet: THREE.Vector3): number {
    return Math.hypot(feet.x - this.place.x, feet.z - this.place.z);
  }

  private notice(distance: number): void {
    const { near, far } = YUTA.notice;
    if (this.state === 'sitting' && distance < near) {
      this.state = 'rising';
      this.play('Rise');
    } else if (
      this.state === 'standing' &&
      this.current === 'Idle' &&
      distance > far
    ) {
      this.state = 'lowering';
      this.play('SitDown');
    }
  }

  private fadeAway(delta: number): void {
    this.opacity = Math.max(0, this.opacity - delta / YUTA.vanishTime);
    for (const material of this.materials) material.opacity = this.opacity;
  }

  private lookAt(delta: number, inyo: THREE.Vector3, distance: number): void {
    const { within, yaw, pitch, rate, chestShare, eyes } = YUTA.look;
    const isLooking =
      distance < within && !Yuta.LOOKS_AWAY.includes(this.current);
    let toYaw = 0;
    let toPitch = 0;
    if (isLooking) {
      const { place } = this;
      const bearing = Math.atan2(inyo.x - place.x, inyo.z - place.z);
      const side = Math.atan2(
        Math.sin(bearing - place.yaw),
        Math.cos(bearing - place.yaw),
      );
      const drop = place.y + eyes - (inyo.y + 1.3);
      toYaw = THREE.MathUtils.clamp(side, -yaw, yaw);
      toPitch = THREE.MathUtils.clamp(
        Math.atan2(drop, Math.max(distance, 1)),
        -pitch,
        pitch,
      );
    }
    this.lookYaw = THREE.MathUtils.damp(this.lookYaw, toYaw, rate, delta);
    this.lookPitch = THREE.MathUtils.damp(this.lookPitch, toPitch, rate, delta);
    this.turnBone(this.chest, this.lookYaw * chestShare, 0);
    this.turnBone(this.head, this.lookYaw * (1 - chestShare), this.lookPitch);
  }

  private turnBone(bone: THREE.Object3D, yaw: number, pitch: number): void {
    const { turn, parentTurn, side } = this;
    bone.parent?.getWorldQuaternion(parentTurn);
    turn
      .setFromAxisAngle(THREE.Object3D.DEFAULT_UP, yaw)
      .multiply(this.nod.setFromAxisAngle(side, pitch));
    bone.quaternion
      .premultiply(parentTurn)
      .premultiply(turn)
      .premultiply(parentTurn.invert());
  }

  private setModel(model: THREE.Object3D): void {
    const { x, y, z, yaw } = this.place;
    this.root.position.set(x, y, z);
    this.root.rotation.y = yaw;
    this.root.scale.setScalar(YUTA.scale);
    this.root.add(model);
    model.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      const mesh = child as THREE.Mesh;
      const own = mesh.material;
      if (own instanceof THREE.MeshStandardMaterial) {
        const material = new THREE.MeshLambertMaterial({ map: own.map });
        mesh.material = material;
        this.materials.push(material);
        own.dispose();
      }
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
    });
  }

  private setActions(clips: readonly THREE.AnimationClip[]): void {
    for (const clip of clips) {
      const action = this.mixer.clipAction(clip);
      const name = clip.name as YutaClip;
      if (Yuta.ONCE.includes(name)) {
        action.setLoop(THREE.LoopOnce, 1);
        action.clampWhenFinished = true;
      }
      this.actions.set(name, action);
    }
    this.mixer.addEventListener('finished', this.onFinished);
    this.actions.get('Sit')?.play();
  }

  private readonly onFinished = ({
    action,
  }: {
    action: THREE.AnimationAction;
  }): void => {
    if (action !== this.actions.get(this.current)) return;
    switch (this.current) {
      case 'Rise':
        this.state = 'standing';
        this.play('Greet');
        break;
      case 'SitDown':
        this.state = 'sitting';
        this.play('Sit');
        break;
      case 'Greet':
      case 'Talk':
      case 'Show':
      case 'Thanks':
      case 'Think':
      case 'Nod':
      case 'Tell':
      case 'Surprise':
      case 'Shrug':
        this.play('Idle');
        break;
      case 'Sit':
      case 'Idle':
        break;
    }
  };

  private static bone(root: THREE.Object3D, name: string): THREE.Object3D {
    const bone = root.getObjectByName(name);
    if (!bone) throw new Error(`Yuta has no ${name} bone`);
    return bone;
  }
}
