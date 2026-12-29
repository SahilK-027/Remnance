import * as THREE from 'three';
import { WATER_FOAM } from '../../../Config/waterFoam';

export default class FoamRibbon {
  private static readonly ROWS = WATER_FOAM.trail.samples + 1;

  private readonly strips: number;
  private readonly places: THREE.BufferAttribute; // x, z, foam width
  private readonly lines: THREE.BufferAttribute; // distance travelled, side, age, strength
  private readonly geometry: THREE.BufferGeometry; // its sphere stays at the origin, or it is sorted under the water

  public readonly mesh: THREE.Mesh;

  public constructor(material: THREE.Material, strips: number) {
    this.strips = strips;
    this.places = FoamRibbon.createAttribute(strips, 3);
    this.lines = FoamRibbon.createAttribute(strips, 4);
    this.geometry = this.createGeometry();
    this.mesh = new THREE.Mesh(this.geometry, material);
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
  }

  public setPoint(
    strip: number,
    row: number,
    side: number,
    x: number,
    z: number,
    width: number,
  ): void {
    this.places.setXYZ(this.index(strip, row, side), x, z, width);
  }

  public setLine(
    strip: number,
    row: number,
    side: number,
    distance: number,
    age: number,
    strength: number,
  ): void {
    const index = this.index(strip, row, side);
    this.lines.setXYZW(index, distance, side, age, strength);
  }

  public show(rows: number): void {
    this.mesh.visible = rows > 1;
    if (!this.mesh.visible) return;
    this.geometry.setDrawRange(0, (rows - 1) * this.strips * 6);
    this.places.needsUpdate = true;
    this.lines.needsUpdate = true;
  }

  public destroy(): void {
    this.geometry.dispose();
    this.mesh.removeFromParent();
  }

  private index(strip: number, row: number, side: number): number {
    return (row * this.strips + strip) * 2 + (side > 0 ? 1 : 0);
  }

  private createGeometry(): THREE.BufferGeometry {
    const index: number[] = [];
    for (let row = 0; row < FoamRibbon.ROWS - 1; row++)
      for (let strip = 0; strip < this.strips; strip++) {
        const left = this.index(strip, row, -1);
        const right = this.index(strip, row, 1);
        const nextLeft = this.index(strip, row + 1, -1);
        const nextRight = this.index(strip, row + 1, 1);
        index.push(left, right, nextLeft, right, nextRight, nextLeft);
      }
    const geometry = new THREE.BufferGeometry();
    geometry.setIndex(index);
    geometry.setAttribute('position', this.places);
    geometry.setAttribute('aLine', this.lines);
    geometry.setDrawRange(0, 0);
    geometry.boundingSphere = new THREE.Sphere();
    return geometry;
  }

  private static createAttribute(
    strips: number,
    size: number,
  ): THREE.BufferAttribute {
    const count = FoamRibbon.ROWS * strips * 2;
    const attribute = new THREE.BufferAttribute(
      new Float32Array(count * size),
      size,
    );
    return attribute.setUsage(THREE.DynamicDrawUsage);
  }
}
