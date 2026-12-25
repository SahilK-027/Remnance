import * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { ARCHERY } from '../../../Config/archery';
import type { ArcheryPropBones, AttachTransform } from '../../../Types/archery';

export default class ArcheryProps {
  private static readonly AXES_SIZE = 0.5;

  private readonly mixer: THREE.AnimationMixer;
  private readonly stretch: THREE.AnimationAction | null;
  private readonly release: THREE.AnimationAction | null;
  private readonly bowBone: THREE.Object3D;
  private readonly quiverBone: THREE.Object3D;
  private readonly drawHandBone: THREE.Object3D;
  private readonly pinchBones: ArcheryPropBones['pinch'];
  private readonly stringBone: THREE.Object3D;
  private readonly stringRest: THREE.Vector3;
  private readonly fingers: THREE.Vector3; // world position between her thumb and finger
  private readonly pull: THREE.Vector3; // the fingers in the bow's own space
  private grip: number; // 0 the string is free, 1 it sits in her fingers
  private isDrawing: boolean;
  private readonly axes: THREE.AxesHelper[];

  public readonly bow: THREE.Object3D;
  public readonly quiver: THREE.Object3D;
  public readonly nockArrow: THREE.Object3D;
  public readonly props: readonly THREE.Object3D[];
  public readonly releaseDuration: number;

  public constructor(
    bones: ArcheryPropBones,
    bow: GLTF,
    quiver: GLTF,
    arrow: THREE.Object3D,
  ) {
    this.bow = bow.scene;
    this.quiver = quiver.scene;
    this.nockArrow = arrow.clone(true);
    this.props = [this.bow, this.quiver, this.nockArrow];
    this.bowBone = bones.bow;
    this.quiverBone = bones.quiver;
    this.drawHandBone = bones.drawHand;
    this.pinchBones = bones.pinch;
    this.stringBone = ArcheryProps.findString(this.bow);
    this.stringRest = this.stringBone.position.clone();
    this.fingers = new THREE.Vector3();
    this.pull = new THREE.Vector3();
    this.grip = 0;
    this.isDrawing = false;
    this.mixer = new THREE.AnimationMixer(this.bow);
    this.stretch = this.createAction(bow.animations, /stretch/i);
    this.release = this.createAction(bow.animations, /release/i);
    this.releaseDuration = this.release?.getClip().duration ?? 0;
    this.axes = [];

    this.applyRestTransforms();
    this.setMeshes();
  }

  public park(scene: THREE.Scene): void {
    for (const prop of this.props) {
      prop.visible = false;
      scene.add(prop);
    }
  }

  public attach(): void {
    this.bowBone.add(this.bow);
    this.quiverBone.add(this.quiver);
    this.drawHandBone.add(this.nockArrow);
    this.bow.visible = true;
    this.quiver.visible = true;
    this.nockArrow.visible = false;
  }

  public detach(scene: THREE.Scene): void {
    this.stopBow();
    this.park(scene);
  }

  public seatBow(aiming: boolean): void {
    if (!aiming) this.isDrawing = false;
    ArcheryProps.applyTransform(
      this.bow,
      aiming ? ARCHERY.bowAim : ARCHERY.bow,
    );
  }

  public applyRestTransforms(): void {
    ArcheryProps.applyTransform(this.bow, ARCHERY.bow);
    ArcheryProps.applyTransform(this.quiver, ARCHERY.quiver);
    ArcheryProps.applyTransform(this.nockArrow, ARCHERY.nockArrow);
  }

  public showNock(show: boolean): void {
    this.nockArrow.visible = show;
  }

  public playStretch(): void {
    this.release?.stop();
    this.stretch?.reset().play();
    if (this.stretch) this.stretch.paused = true;
    this.grip = 0;
    this.isDrawing = true;
  }

  public playRelease(): void {
    this.isDrawing = false;
    this.stretch?.stop();
    this.release?.reset().play();
  }

  public stopStretch(): void {
    this.isDrawing = false;
    this.stretch?.stop();
  }

  public showAxes(show: boolean): void {
    if (show && this.axes.length === 0) {
      for (const prop of [this.bow, this.quiver]) {
        const helper = new THREE.AxesHelper(ArcheryProps.AXES_SIZE);
        helper.material.depthTest = false;
        helper.material.fog = false;
        helper.renderOrder = 999;
        prop.add(helper);
        this.axes.push(helper);
      }
    }
    for (const helper of this.axes) helper.visible = show;
  }

  public update(delta: number): void {
    const isHeld = this.isDrawing && this.takeString(delta);
    this.mixer.update(delta);
    if (isHeld) this.stringBone.position.lerp(this.pull, this.grip);
  }

  public destroy(): void {
    this.stopBow();
    this.mixer.uncacheRoot(this.bow);
    for (const helper of this.axes) {
      helper.removeFromParent();
      helper.dispose();
    }
    for (const prop of this.props) prop.removeFromParent();
  }

  private takeString(delta: number): boolean {
    const { stretch, stringRest, pull, fingers } = this;
    const { fullPull, reach, side, gripTime } = ARCHERY.string;
    const space = this.stringBone.parent;
    if (!stretch || !space) return false;
    const [thumb, finger] = this.pinchBones;
    this.bow.updateWorldMatrix(true, true);
    thumb.getWorldPosition(fingers);
    fingers.lerp(finger.getWorldPosition(pull), 0.5);
    this.drawHandBone.worldToLocal(this.nockArrow.position.copy(fingers));
    space.worldToLocal(pull.copy(fingers));
    const drawn = stringRest.y - pull.y;
    if (this.grip === 0) {
      const across = Math.hypot(pull.x - stringRest.x, pull.z - stringRest.z);
      if (Math.abs(drawn) > reach || across > side) return false;
    }
    this.grip = Math.min(1, this.grip + delta / gripTime);
    const share = THREE.MathUtils.clamp(drawn / fullPull, 0, 1);
    stretch.time = share * this.grip * stretch.getClip().duration;
    return true;
  }

  private stopBow(): void {
    this.isDrawing = false;
    this.stretch?.stop();
    this.release?.stop();
  }

  private setMeshes(): void {
    for (const prop of this.props) {
      prop.traverse((child) => {
        if (!(child instanceof THREE.Mesh)) return;
        child.frustumCulled = false;
        child.castShadow = true;
        child.receiveShadow = true;
      });
    }
  }

  private createAction(
    clips: readonly THREE.AnimationClip[],
    pattern: RegExp,
  ): THREE.AnimationAction | null {
    const clip = clips.find((candidate) => pattern.test(candidate.name));
    if (!clip) return null;
    const action = this.mixer.clipAction(clip);
    action.setLoop(THREE.LoopOnce, 1);
    action.clampWhenFinished = true;
    return action;
  }

  private static findString(bow: THREE.Object3D): THREE.Object3D {
    const { bone } = ARCHERY.string;
    const found = bow.getObjectByName(bone);
    if (!found) throw new Error(`The bow has no bone "${bone}"`);
    return found;
  }

  private static applyTransform(
    object: THREE.Object3D,
    transform: AttachTransform,
  ): void {
    object.position.set(...transform.position);
    object.rotation.set(...transform.rotation);
    object.scale.setScalar(transform.scale);
  }
}
