import * as THREE from 'three';
import type { FootPrint, FootPrintsConfig } from '../../../Types/animals';
import FootPlant from '../../Sim/Movement/FootPlant';

interface Sole {
  readonly bone: THREE.Object3D;
  readonly middle: THREE.Vector3; // in the bone's frame
  readonly standing: number;
  readonly length: number;
  readonly width: number;
}

export default class FootPrints {
  private static readonly SOLE_BAND = 0.02;
  private static readonly ANY_WAY = -Infinity; // a foot lands whichever way it moves

  private readonly config: FootPrintsConfig;
  private readonly group: THREE.Object3D;
  private readonly soles: readonly Sole[];
  private readonly plant: FootPlant;
  private readonly heights: Float32Array;
  private readonly along: Float32Array;
  private readonly spots: readonly THREE.Vector3[];
  private readonly local: THREE.Vector3;

  public constructor(
    config: FootPrintsConfig,
    group: THREE.Object3D,
    model: THREE.Object3D,
  ) {
    this.config = config;
    this.group = group;
    this.local = new THREE.Vector3();
    this.soles = this.measureAll(model);
    const count = this.soles.length;
    this.plant = new FootPlant(count);
    this.heights = new Float32Array(count);
    this.along = new Float32Array(count);
    this.spots = this.soles.map(() => new THREE.Vector3());
  }

  public reset(): void {
    this.plant.reset();
  }

  public update(
    delta: number,
    speed: number,
    onPrint: (print: FootPrint) => void,
    feet: readonly { readonly lift: number }[] = [],
  ): void {
    if (delta <= 0) return;
    const { group, local } = this;
    for (const [i, { bone, middle, standing }] of this.soles.entries()) {
      const spot = this.spots[i];
      if (!spot) continue;
      bone.updateWorldMatrix(true, false);
      spot.copy(middle).applyMatrix4(bone.matrixWorld);
      group.worldToLocal(local.copy(spot));
      const lift = Math.min(feet[i]?.lift ?? 0, this.config.maxLift);
      this.heights[i] = local.y - standing - lift;
      this.along[i] = local.z;
    }
    const { prints } = this.config;
    const yaw = group.rotation.y;
    this.plant.update(
      delta,
      this.heights,
      this.along,
      prints.band,
      FootPrints.ANY_WAY,
      (i) => {
        const sole = this.soles[i];
        const spot = this.spots[i];
        if (!sole || !spot) return;
        onPrint({
          x: spot.x,
          y: spot.y,
          z: spot.z,
          heading: Math.atan2(Math.cos(yaw), Math.sin(yaw)),
          length: sole.length * prints.size,
          width: sole.width * prints.size,
          speed,
        });
      },
    );
  }

  private measureAll(model: THREE.Object3D): Sole[] {
    this.group.updateMatrixWorld(true);
    return this.config.legs.map(({ sole }) => this.measure(model, sole));
  }

  private measure(model: THREE.Object3D, names: readonly string[]): Sole {
    const bones = names.map((name) => model.getObjectByName(name));
    const [bone] = bones;
    if (!bone || bones.includes(undefined))
      throw new Error(
        `${this.config.name} has no bones "${names.join('", "')}"`,
      );
    const points = this.pointsOn(model, names);
    const lowest = points.reduce((low, { y }) => Math.min(low, y), Infinity);
    const box = new THREE.Box3().setFromPoints(
      points.filter(({ y }) => y < lowest + FootPrints.SOLE_BAND),
    );
    if (box.isEmpty())
      throw new Error(`${this.config.name} has no sole on "${bone.name}"`);
    const middle = box.getCenter(new THREE.Vector3()).setY(lowest);
    const size = box.getSize(this.local);
    return {
      bone,
      length: size.z / 2,
      width: size.x / 2,
      standing: lowest,
      middle: bone.worldToLocal(this.group.localToWorld(middle)),
    };
  }

  private pointsOn(
    model: THREE.Object3D,
    names: readonly string[],
  ): THREE.Vector3[] {
    const points: THREE.Vector3[] = [];
    model.traverse((child) => {
      if (!(child instanceof THREE.SkinnedMesh)) return;
      const isSole = child.skeleton.bones.map(({ name }) =>
        names.includes(name),
      );
      const geometry = child.geometry as THREE.BufferGeometry;
      const { skinIndex, skinWeight, position } = geometry.attributes;
      if (!skinIndex || !skinWeight || !position) return;
      for (let i = 0; i < position.count; i++) {
        let weight = 0;
        for (let k = 0; k < 4; k++) {
          if (isSole[skinIndex.getComponent(i, k)])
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
