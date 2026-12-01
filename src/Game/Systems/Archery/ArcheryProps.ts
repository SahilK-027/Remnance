import * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { ARCHERY } from '../../../Config/archery';
import type { ArcheryPropBones, AttachTransform } from '../../../Types/archery';

export default class ArcheryProps {
  private static readonly AXES_SIZE = 0.5; // in the prop's own units

  private readonly mixer: THREE.AnimationMixer;
  private readonly stretch: THREE.AnimationAction | null;
  private readonly release: THREE.AnimationAction | null;
  private readonly bowBone: THREE.Object3D;
  private readonly quiverBone: THREE.Object3D;
  private readonly drawHandBone: THREE.Object3D;
  private readonly axes: THREE.AxesHelper[];

  public readonly bow: THREE.Object3D;
  public readonly quiver: THREE.Object3D;
  public readonly nockArrow: THREE.Object3D;
  public readonly props: readonly THREE.Object3D[];
  public readonly releaseDuration: number; // s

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
  }

  public playRelease(): void {
    this.stretch?.stop();
    this.release?.reset().play();
  }

  public stopStretch(): void {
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
    this.mixer.update(delta);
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

  private stopBow(): void {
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

  private static applyTransform(
    object: THREE.Object3D,
    transform: AttachTransform,
  ): void {
    object.position.set(...transform.position);
    object.rotation.set(...transform.rotation);
    object.scale.setScalar(transform.scale);
  }
}
