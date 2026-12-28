import * as THREE from 'three';
import { BOAT } from '../../../Config/boat';
import type {
  BoatOarSetup,
  OarParams,
  OarPose,
  OarTransform,
  OarTransformConfig,
} from '../../../Types/boat';

export default class BoatOar {
  private static readonly IDLE = -1;

  private readonly hull: THREE.Object3D;
  private readonly hand: THREE.Object3D;
  private readonly hullScale: number;
  private readonly blendFrom: THREE.Matrix4; // pivot placement in hull space when the blend began
  private readonly matrixA: THREE.Matrix4;
  private readonly matrixB: THREE.Matrix4;
  private readonly positionA: THREE.Vector3;
  private readonly positionB: THREE.Vector3;
  private readonly rotationA: THREE.Quaternion;
  private readonly rotationB: THREE.Quaternion;
  private readonly scaleA: THREE.Vector3;
  private readonly scaleB: THREE.Vector3;
  private readonly euler: THREE.Euler;
  private readonly blade: THREE.Object3D; // marks the tip of the blade
  private readonly tip: THREE.Vector3;
  private blendProgress: number;
  private blendDuration: number;

  public readonly params: OarParams;
  public readonly pivot: THREE.Object3D; // rotates about the grip, the mesh slides inside it
  public pose: OarPose;
  public poseLock: OarPose | null; // debug: holds a pose whatever Inyo does

  public constructor(setup: BoatOarSetup) {
    this.hull = setup.hull;
    this.hand = setup.player.bone(BOAT.oarBone);
    this.hullScale = setup.hullScale;
    this.params = BoatOar.defaultParams();
    this.pivot = new THREE.Object3D();
    this.blendFrom = new THREE.Matrix4();
    this.matrixA = new THREE.Matrix4();
    this.matrixB = new THREE.Matrix4();
    this.positionA = new THREE.Vector3();
    this.positionB = new THREE.Vector3();
    this.rotationA = new THREE.Quaternion();
    this.rotationB = new THREE.Quaternion();
    this.scaleA = new THREE.Vector3();
    this.scaleB = new THREE.Vector3();
    this.euler = new THREE.Euler();
    this.blade = new THREE.Object3D();
    this.blade.position.fromArray(BOAT.oarBladeTip);
    this.tip = new THREE.Vector3();
    this.blendProgress = BoatOar.IDLE;
    this.blendDuration = 0;
    this.pose = 'rest';
    this.poseLock = null;

    this.setModel(setup.model);
    this.setPose('rest');
  }

  public bladeTip(): THREE.Vector3 {
    return this.blade.getWorldPosition(this.tip);
  }

  public resetParams(): void {
    Object.assign(this.params, BoatOar.defaultParams());
    this.applyPose();
  }

  public setPose(pose: OarPose): void {
    this.pose = pose;
    const parent = this.parentOf(pose);

    if (this.pivot.parent !== parent) {
      parent.add(this.pivot);
      this.blendProgress = BoatOar.IDLE;
      this.applyPose();
      return;
    }

    this.hull.updateMatrixWorld(true);
    this.pivot.updateWorldMatrix(true, false);
    this.blendFrom
      .copy(this.hull.matrixWorld)
      .invert()
      .multiply(this.pivot.matrixWorld);
    this.blendProgress = 0;
    this.blendDuration = this.params.blend;

    this.applyPose();
  }

  public applyPose(): void {
    const transform = this.params[this.pose];
    this.pivot.position.fromArray(transform.position);
    this.pivot.rotation.fromArray(transform.rotation);
    this.pivot.scale.setScalar(
      this.pose === 'rest' ? transform.scale / this.hullScale : transform.scale,
    );

    if (this.blendProgress >= 0 && this.blendProgress < 1) this.blendToPose();
  }

  public copyPose(from: OarPose, to: OarPose): void {
    const source = this.parentOf(from);
    const target = this.parentOf(to);
    const transform = this.params[from];
    source.updateMatrixWorld(true);
    target.updateMatrixWorld(true);

    const scale = transform.scale / (from === 'rest' ? this.hullScale : 1);
    this.matrixA.compose(
      this.positionA.fromArray(transform.position),
      this.rotationA.setFromEuler(this.euler.fromArray(transform.rotation)),
      this.scaleA.setScalar(scale),
    );
    this.matrixA.premultiply(source.matrixWorld);
    this.matrixA.premultiply(this.matrixB.copy(target.matrixWorld).invert());
    this.matrixA.decompose(this.positionA, this.rotationA, this.scaleA);
    this.euler.setFromQuaternion(this.rotationA);

    this.write(
      this.params[to],
      this.positionA,
      this.euler,
      this.scaleA.x * (to === 'rest' ? this.hullScale : 1),
    );
    if (this.pose === to) this.applyPose();
  }

  public deriveInHandFromRest(): void {
    const pivot = this.pivot;
    const restore = this.pose;

    this.pose = 'rest';
    if (pivot.parent !== this.hull) this.hull.add(pivot);
    this.applyPose();
    this.hull.updateMatrixWorld(true);

    this.hand.updateMatrixWorld(true);
    this.hand.attach(pivot);
    for (const pose of ['seated', 'paddle'] as const) {
      this.write(
        this.params[pose],
        pivot.position,
        pivot.rotation,
        pivot.scale.x,
      );
    }

    this.pose = restore;
    this.setPose(restore);
  }

  public update(delta: number, wanted: OarPose): void {
    if (this.blendProgress >= 0 && this.blendProgress < 1) {
      this.blendProgress = Math.min(
        1,
        this.blendProgress +
          (this.blendDuration > 0 ? delta / this.blendDuration : 1),
      );
    }

    const pose = this.poseLock ?? wanted;
    if (pose !== this.pose) this.setPose(pose);
    else this.applyPose();
  }

  public destroy(): void {
    this.pivot.removeFromParent();
  }

  private parentOf(pose: OarPose): THREE.Object3D {
    return pose === 'rest' ? this.hull : this.hand;
  }

  private blendToPose(): void {
    const pivot = this.pivot;
    const parent = pivot.parent;
    if (!parent) return;

    const progress = this.blendProgress;
    const eased = progress * progress * (3 - 2 * progress);

    parent.updateWorldMatrix(true, false);
    pivot.updateWorldMatrix(false, false);
    this.hull.updateMatrixWorld(true);
    const hullInverse = this.matrixA.copy(this.hull.matrixWorld).invert();
    const target = this.matrixB.multiplyMatrices(
      hullInverse,
      pivot.matrixWorld,
    );

    this.blendFrom.decompose(this.positionA, this.rotationA, this.scaleA);
    target.decompose(this.positionB, this.rotationB, this.scaleB);
    this.positionA.lerp(this.positionB, eased);
    this.rotationA.slerp(this.rotationB, eased);
    this.scaleA.lerp(this.scaleB, eased);

    const blended = this.matrixB.compose(
      this.positionA,
      this.rotationA,
      this.scaleA,
    );
    const local = this.matrixA
      .copy(parent.matrixWorld)
      .invert()
      .multiply(this.hull.matrixWorld)
      .multiply(blended);
    local.decompose(pivot.position, pivot.quaternion, pivot.scale);
  }

  private write(
    transform: OarTransform,
    position: THREE.Vector3,
    rotation: THREE.Euler,
    scale: number,
  ): void {
    transform.position = [position.x, position.y, position.z];
    transform.rotation = [rotation.x, rotation.y, rotation.z];
    transform.scale = scale;
  }

  private setModel(model: THREE.Object3D): void {
    model.position.fromArray(BOAT.oarGripOffset);
    model.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        child.castShadow = true;
        child.receiveShadow = true;
      }
    });
    model.add(this.blade);
    this.pivot.add(model);
  }

  private static copyTransform(source: OarTransformConfig): OarTransform {
    const { position, rotation } = source;
    return {
      position: [position[0], position[1], position[2]],
      rotation: [rotation[0], rotation[1], rotation[2]],
      scale: source.scale,
    };
  }

  private static defaultParams(): OarParams {
    return {
      blend: BOAT.oarPoseBlend,
      rest: BoatOar.copyTransform(BOAT.oarRest),
      seated: BoatOar.copyTransform(BOAT.oarSeated),
      paddle: BoatOar.copyTransform(BOAT.oarHand),
    };
  }
}
