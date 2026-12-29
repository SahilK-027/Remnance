import * as THREE from 'three';
import { WATER_FOAM } from '../../../Config/waterFoam';
import roadsFragment from '../../../Shaders/WaterFoam/foamRoads.frag';
import roadsVertex from '../../../Shaders/WaterFoam/foamRoads.vert';
import type { RoadsLook } from '../../../Types/waterFoam';
import FoamTrail from './FoamTrail';
import type WaterFoam from './WaterFoam';

export default class FoamRoads {
  private static readonly ROWS = WATER_FOAM.trail.samples + 1;
  private static readonly COLUMNS = 3; // right edge, middle, left edge
  private static readonly ROOM = 1.45; // × a road's half width, for its uneven edge

  private readonly foam: WaterFoam;
  private readonly look: RoadsLook;
  private readonly trail: FoamTrail;
  private readonly places: THREE.BufferAttribute; // x, z
  private readonly lines: THREE.BufferAttribute; // distance travelled, distance across, age, strength
  private readonly hurries: THREE.BufferAttribute; // extra age, for fading only
  private readonly geometry: THREE.BufferGeometry; // its sphere stays at the origin, or it is sorted under the water
  private readonly material: THREE.ShaderMaterial;
  private readonly mesh: THREE.Mesh;

  public constructor(foam: WaterFoam, look: RoadsLook) {
    this.foam = foam;
    this.look = look;
    this.trail = new FoamTrail(look.life);
    this.places = FoamRoads.createAttribute(3);
    this.lines = FoamRoads.createAttribute(4);
    this.hurries = FoamRoads.createAttribute(1);
    this.geometry = this.createGeometry();
    this.material = foam.createRibbonMaterial(
      roadsFragment,
      {
        uCell: { value: look.cell },
        uSide: { value: look.side },
        uHalf: { value: look.half },
        uGrow: { value: look.grow },
        uBlade: { value: look.bladeStep },
      },
      roadsVertex,
    );
    this.mesh = new THREE.Mesh(this.geometry, this.material);
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    foam.group.add(this.mesh);
  }

  public hurry(seconds: number): void {
    this.trail.hurry(seconds / this.look.life);
  }

  public update(
    delta: number,
    x: number,
    z: number,
    yaw: number,
    left: number,
    right: number,
  ): void {
    const { trail, foam } = this;
    const strength = Math.max(left, right);
    const isShown = trail.step(foam.time, x, z, yaw, strength, left, right);
    this.mesh.visible = isShown && trail.length > 1;
    if (!isShown) return;
    for (let row = 0; row < trail.length; row++) this.write(row);
    const cells = (trail.length - 1) * (FoamRoads.COLUMNS - 1);
    this.geometry.setDrawRange(0, cells * 6);
    for (const attribute of [this.places, this.lines, this.hurries])
      attribute.needsUpdate = true;
    trail.lay(delta);
  }

  public destroy(): void {
    this.geometry.dispose();
    this.material.dispose();
    this.mesh.removeFromParent();
  }

  private write(row: number): void {
    const { side, half, grow, life } = this.look;
    const sample = this.trail.at(row);
    const age = Math.min(1, (this.foam.time - sample.time) / life);
    const road = half + grow * (1 - (1 - age) ** 2);
    const reach = side + road * FoamRoads.ROOM;
    const strengths = [
      sample.right,
      (sample.left + sample.right) / 2,
      sample.left,
    ];
    for (const [column, strength] of strengths.entries()) {
      const across = (column - 1) * reach;
      const index = row * FoamRoads.COLUMNS + column;
      this.places.setXYZ(
        index,
        sample.x + sample.sideX * across,
        sample.z + sample.sideZ * across,
        0,
      );
      this.lines.setXYZW(index, sample.distance, across, age, strength);
      this.hurries.setX(index, sample.hurry);
    }
  }

  private createGeometry(): THREE.BufferGeometry {
    const { ROWS, COLUMNS } = FoamRoads;
    const index: number[] = [];
    for (let row = 0; row < ROWS - 1; row++)
      for (let column = 0; column < COLUMNS - 1; column++) {
        const near = row * COLUMNS + column;
        const far = near + COLUMNS;
        index.push(near, near + 1, far, near + 1, far + 1, far);
      }
    const geometry = new THREE.BufferGeometry();
    geometry.setIndex(index);
    geometry.setAttribute('position', this.places);
    geometry.setAttribute('aLine', this.lines);
    geometry.setAttribute('aHurry', this.hurries);
    geometry.setDrawRange(0, 0);
    geometry.boundingSphere = new THREE.Sphere();
    return geometry;
  }

  private static createAttribute(size: number): THREE.BufferAttribute {
    const count = FoamRoads.ROWS * FoamRoads.COLUMNS;
    const values = new Float32Array(count * size);
    const attribute = new THREE.BufferAttribute(values, size);
    return attribute.setUsage(THREE.DynamicDrawUsage);
  }
}
