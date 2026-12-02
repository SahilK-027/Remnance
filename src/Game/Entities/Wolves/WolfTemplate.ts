import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import type { WolfPaw } from '../../../Types/wolves';

export default class WolfTemplate {
  private static readonly HEAD = 'Head_013';
  private static readonly NECK = 'Neck_1_00';
  private static readonly WAIST = 'Waist_020';
  private static readonly PAW_BONES = [
    'Toe_1_FL_08',
    'Toe_1_FR_012',
    'Toe_1_BL_024',
    'Toe_1_BR_029',
  ]; // front left, front right, back left, back right
  private static readonly PAW_WEIGHT = 0.5; // share of a vertex's skin a paw bone must carry
  private static readonly DROPPED_CLIPS = new Set(['Fall']); // a broken single pose

  private readonly rawLength: number; // model units, longest horizontal side in Idle
  private readonly rawHeight: number;
  private readonly rawBody: THREE.Vector3; // midway waist to neck, model units under the offset
  private readonly rawHead: THREE.Vector3;

  public readonly scene: THREE.Object3D;
  public readonly clips: Map<string, THREE.AnimationClip>;
  public readonly pivotYaw: number; // rad that turns the head toward +Z
  public readonly offset: THREE.Vector3; // model units, feet on y = 0 and the body centred
  public readonly paws: readonly WolfPaw[] | null;
  public readonly bodyCentre: THREE.Vector3; // m in holder space at size 1
  public readonly headLocal: THREE.Vector3; // m in holder space at size 1
  public scale: number;
  public height: number; // m, Idle pose at size 1

  public constructor(
    model: THREE.Object3D,
    clips: readonly THREE.AnimationClip[],
    length: number,
  ) {
    this.scene = model;
    this.clips = new Map();
    this.addClips(clips);
    const idle = this.clips.get('Idle');
    if (!idle) throw new Error('Wolf Idle clip missing');

    const offset = new THREE.Group();
    const pivot = new THREE.Group();
    const probe = cloneSkinned(model);
    pivot.add(probe);
    offset.add(pivot);
    const mixer = new THREE.AnimationMixer(probe);
    mixer.clipAction(idle).play();
    mixer.update(0);
    const skin = (): void => {
      offset.updateMatrixWorld(true);
      probe.traverse((child) => {
        if (child instanceof THREE.SkinnedMesh) child.skeleton.update();
      });
    };

    skin();
    const first = new THREE.Box3().setFromObject(probe, true);
    const centre = first.getCenter(new THREE.Vector3());
    const head = WolfTemplate.worldOf(probe, WolfTemplate.HEAD);
    this.pivotYaw = -Math.atan2(head.x - centre.x, head.z - centre.z);
    pivot.rotation.y = this.pivotYaw;
    skin();
    const box = new THREE.Box3().setFromObject(pivot, true);
    const turned = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());
    this.offset = new THREE.Vector3(-turned.x, -box.min.y, -turned.z);
    this.rawLength = Math.max(size.x, size.z);
    this.rawHeight = size.y;

    offset.position.copy(this.offset);
    skin();
    const waist = probe.getObjectByName(WolfTemplate.WAIST);
    const neck = probe.getObjectByName(WolfTemplate.NECK);
    this.rawBody =
      waist && neck
        ? waist
            .getWorldPosition(new THREE.Vector3())
            .add(neck.getWorldPosition(new THREE.Vector3()))
            .multiplyScalar(0.5)
        : new THREE.Vector3(0, size.y * 0.55, 0);
    this.rawHead = WolfTemplate.worldOf(probe, WolfTemplate.HEAD);
    this.paws = WolfTemplate.measurePaws(probe);
    this.bodyCentre = new THREE.Vector3();
    this.headLocal = new THREE.Vector3();
    this.scale = 1;
    this.height = 0;
    this.setLength(length);

    mixer.stopAllAction();
    mixer.uncacheRoot(probe);
  }

  public setLength(length: number): void {
    this.scale = length / this.rawLength;
    this.height = this.rawHeight * this.scale;
    this.bodyCentre.copy(this.rawBody).multiplyScalar(this.scale);
    this.headLocal.copy(this.rawHead).multiplyScalar(this.scale);
  }

  public addClips(clips: readonly THREE.AnimationClip[]): void {
    for (const clip of clips) {
      if (!WolfTemplate.DROPPED_CLIPS.has(clip.name))
        this.clips.set(clip.name, clip);
    }
  }

  private static worldOf(root: THREE.Object3D, name: string): THREE.Vector3 {
    const bone = root.getObjectByName(name);
    if (!bone) throw new Error(`Wolf bone ${name} missing`);
    return bone.getWorldPosition(new THREE.Vector3());
  }

  private static measurePaws(model: THREE.Object3D): WolfPaw[] | null {
    const meshes: THREE.SkinnedMesh[] = [];
    model.traverse((child) => {
      if (child instanceof THREE.SkinnedMesh)
        meshes.push(child as THREE.SkinnedMesh);
    });
    const vertices = (mesh: THREE.SkinnedMesh): number =>
      mesh.geometry.getAttribute('position').count;
    const found = meshes.reduce<THREE.SkinnedMesh | null>(
      (best, mesh) => (!best || vertices(mesh) > vertices(best) ? mesh : best),
      null,
    );
    if (!found) return null;
    const { position, skinIndex, skinWeight } = found.geometry.attributes;
    if (!position || !skinIndex || !skinWeight) return null;
    const vertex = new THREE.Vector3();
    const toBone = new THREE.Matrix4();
    const paws: WolfPaw[] = [];
    for (const name of WolfTemplate.PAW_BONES) {
      const boneIndex = found.skeleton.bones.findIndex(
        (bone) => bone.name === name,
      );
      const bone = found.skeleton.bones[boneIndex];
      const inverse = found.skeleton.boneInverses[boneIndex];
      if (!bone || !inverse) return null;
      toBone.multiplyMatrices(inverse, found.bindMatrix);
      const centre = new THREE.Vector3();
      const min = new THREE.Vector3(Infinity, Infinity, Infinity);
      const max = new THREE.Vector3(-Infinity, -Infinity, -Infinity);
      let count = 0;
      for (let i = 0; i < position.count; i++) {
        let weight = 0;
        for (let k = 0; k < 4; k++) {
          if (skinIndex.getComponent(i, k) === boneIndex)
            weight += skinWeight.getComponent(i, k);
        }
        if (weight < WolfTemplate.PAW_WEIGHT) continue;
        vertex.fromBufferAttribute(position, i).applyMatrix4(toBone);
        centre.add(vertex);
        min.min(vertex);
        max.max(vertex);
        count++;
      }
      if (count === 0) return null;
      centre.multiplyScalar(1 / count);
      const standing = vertex.copy(centre).applyMatrix4(bone.matrixWorld).y;
      paws.push({
        bone: name,
        local: centre,
        standing,
        length: max.x - min.x,
        width: max.z - min.z,
      });
    }
    return paws;
  }
}
