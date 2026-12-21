import * as THREE from 'three';
import { HORSE } from '../../../Config/horse';
import type { HorseFoot, HorsePrint } from '../../../Types/horse';
import FootPlant from '../../Sim/Movement/FootPlant';

interface Hoof {
  readonly bone: THREE.Object3D;
  readonly sole: THREE.Vector3; // middle of the sole in the bone's frame
  readonly standing: number; // m over his feet in the first idle frame
  readonly length: number; // m, half the sole's length
  readonly width: number; // m, half its width
}

export default class HorseHooves {
  private static readonly BONES = [
    'pasternFL',
    'pasternFR',
    'pasternHL',
    'pasternHR',
  ] as const; // in the order of HorseLegs.CHAINS
  private static readonly SOLE_BAND = 0.02; // m over the lowest point that still counts as sole
  private static readonly ANY_WAY = -Infinity; // a hoof lands whichever way it moves

  private readonly group: THREE.Object3D;
  private readonly hooves: readonly Hoof[];
  private readonly plant: FootPlant;
  private readonly heights: Float32Array; // m above standing height
  private readonly along: Float32Array; // m ahead of his centre
  private readonly spots: readonly THREE.Vector3[]; // soles in the world
  private readonly local: THREE.Vector3;

  public constructor(group: THREE.Object3D, model: THREE.Object3D) {
    this.group = group;
    this.local = new THREE.Vector3();
    this.hooves = this.measureAll(model);
    const count = this.hooves.length;
    this.plant = new FootPlant(count);
    this.heights = new Float32Array(count);
    this.along = new Float32Array(count);
    this.spots = this.hooves.map(() => new THREE.Vector3());
  }

  public reset(): void {
    this.plant.reset();
  }

  public update(
    delta: number,
    speed: number,
    feet: readonly HorseFoot[],
    onPrint: (print: HorsePrint) => void,
  ): void {
    if (delta <= 0) return;
    const { group, local } = this;
    for (const [i, { bone, sole, standing }] of this.hooves.entries()) {
      const spot = this.spots[i];
      if (!spot) continue;
      bone.updateWorldMatrix(true, false);
      spot.copy(sole).applyMatrix4(bone.matrixWorld);
      group.worldToLocal(local.copy(spot));
      const lift = Math.min(feet[i]?.lift ?? 0, HORSE.maxLift);
      this.heights[i] = local.y - standing - lift;
      this.along[i] = local.z;
    }
    const { prints } = HORSE;
    const yaw = group.rotation.y;
    this.plant.update(
      delta,
      this.heights,
      this.along,
      prints.band,
      HorseHooves.ANY_WAY,
      (i) => {
        const hoof = this.hooves[i];
        const spot = this.spots[i];
        if (!hoof || !spot) return;
        onPrint({
          x: spot.x,
          y: spot.y,
          z: spot.z,
          heading: Math.atan2(Math.cos(yaw), Math.sin(yaw)),
          length: hoof.length * prints.size,
          width: hoof.width * prints.size,
          speed,
        });
      },
    );
  }

  private measureAll(model: THREE.Object3D): Hoof[] {
    this.group.updateMatrixWorld(true);
    return HorseHooves.BONES.map((name) => this.measure(model, name));
  }

  private measure(model: THREE.Object3D, name: string): Hoof {
    const bone = model.getObjectByName(name);
    if (!bone) throw new Error(`Horse bone "${name}" is missing`);
    const points = this.pointsOn(model, bone);
    const lowest = points.reduce((low, { y }) => Math.min(low, y), Infinity);
    const box = new THREE.Box3().setFromPoints(
      points.filter(({ y }) => y < lowest + HorseHooves.SOLE_BAND),
    );
    if (box.isEmpty()) throw new Error(`Horse bone "${name}" has no hoof`);
    const sole = box.getCenter(new THREE.Vector3()).setY(lowest);
    const size = box.getSize(this.local);
    return {
      bone,
      length: size.z / 2,
      width: size.x / 2,
      standing: lowest,
      sole: bone.worldToLocal(this.group.localToWorld(sole)),
    };
  }

  private pointsOn(
    model: THREE.Object3D,
    bone: THREE.Object3D,
  ): THREE.Vector3[] {
    const points: THREE.Vector3[] = [];
    model.traverse((child) => {
      if (!(child instanceof THREE.SkinnedMesh)) return;
      const index = child.skeleton.bones.findIndex((one) => one === bone);
      const geometry = child.geometry as THREE.BufferGeometry;
      const { skinIndex, skinWeight, position } = geometry.attributes;
      if (index < 0 || !skinIndex || !skinWeight || !position) return;
      for (let i = 0; i < position.count; i++) {
        let weight = 0;
        for (let k = 0; k < 4; k++) {
          if (skinIndex.getComponent(i, k) === index)
            weight += skinWeight.getComponent(i, k);
        }
        if (weight < 0.5) continue;
        const point = child.getVertexPosition(i, new THREE.Vector3());
        child.localToWorld(point);
        points.push(this.group.worldToLocal(point));
      }
    });
    return points;
  }
}
