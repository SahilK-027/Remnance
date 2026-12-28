import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import type { AnimalBody, AnimalRigSetup } from '../../../Types/animals';

export default class AnimalRig {
  private static readonly UP = new THREE.Vector3(0, 1, 0);

  private readonly source: THREE.Object3D;
  private readonly pivotOffset: THREE.Vector3;
  private readonly probe: THREE.Object3D;
  private readonly origin: THREE.Vector3; // the model point the holder stands on

  public readonly scale: number;
  public readonly forwardYaw: number;
  public readonly width: number;
  public readonly height: number;

  public constructor(setup: AnimalRigSetup) {
    this.source = setup.scene;
    this.probe = cloneSkinned(setup.scene);
    const mixer = new THREE.AnimationMixer(this.probe);
    mixer.clipAction(setup.clip).play();
    mixer.update(0);
    this.probe.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(this.probe, true);
    const size = box.getSize(new THREE.Vector3());
    const centre = box.getCenter(new THREE.Vector3());
    const head =
      this.meanBone(setup.headBones) ?? centre.clone().setZ(box.max.z);
    this.forwardYaw = Math.atan2(head.x - centre.x, head.z - centre.z);
    this.scale = setup.length ? setup.length / Math.max(size.x, size.z) : 1;
    this.width = Math.min(size.x, size.z) * this.scale;
    this.height = size.y * this.scale;
    this.origin = AnimalRig.findOrigin(setup, box, centre);
    this.pivotOffset = this.toHolder(this.origin.clone().negate());
  }

  public bodyPoint(bones: readonly RegExp[]): THREE.Vector3 | null {
    const points = bones.map((pattern) => this.meanBone(pattern));
    if (points.some((point) => !point)) return null;
    const mean = new THREE.Vector3();
    for (const point of points) if (point) mean.add(point);
    mean.divideScalar(points.length);
    return this.toHolder(mean.sub(this.origin));
  }

  public createBody(
    material: (source: THREE.Material) => THREE.Material,
  ): AnimalBody {
    const model = cloneSkinned(this.source);
    const meshes: THREE.Mesh[] = [];
    model.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      const mesh = child as THREE.Mesh;
      mesh.material = Array.isArray(mesh.material)
        ? mesh.material.map(material)
        : material(mesh.material);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      meshes.push(mesh);
    });
    const pivot = new THREE.Group();
    pivot.rotation.y = -this.forwardYaw;
    pivot.scale.setScalar(this.scale);
    pivot.position.copy(this.pivotOffset);
    pivot.add(model);
    const holder = new THREE.Group();
    holder.rotation.order = 'YXZ';
    holder.add(pivot);
    return { holder, meshes, model, mixer: new THREE.AnimationMixer(model) };
  }

  private static findOrigin(
    { isPivotKept, isAfloat }: AnimalRigSetup,
    { min }: THREE.Box3,
    centre: THREE.Vector3,
  ): THREE.Vector3 {
    if (isAfloat) return new THREE.Vector3();
    if (isPivotKept) return new THREE.Vector3(0, min.y, 0);
    return new THREE.Vector3(centre.x, min.y, centre.z);
  }

  private meanBone(pattern: RegExp): THREE.Vector3 | null {
    const sum = new THREE.Vector3();
    const point = new THREE.Vector3();
    let count = 0;
    this.probe.traverse((child) => {
      if (!(child instanceof THREE.Bone) || !pattern.test(child.name)) return;
      sum.add(child.getWorldPosition(point));
      count++;
    });
    return count > 0 ? sum.divideScalar(count) : null;
  }

  private toHolder(offset: THREE.Vector3): THREE.Vector3 {
    return offset
      .applyAxisAngle(AnimalRig.UP, -this.forwardYaw)
      .multiplyScalar(this.scale);
  }
}
