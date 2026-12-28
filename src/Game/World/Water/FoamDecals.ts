import * as THREE from 'three';
import { WATER_FOAM } from '../../../Config/waterFoam';

export default class FoamDecals {
  private readonly places: THREE.InstancedBufferAttribute; // x, z, yaw, half size
  private readonly lives: THREE.InstancedBufferAttribute; // birth, duration, kind, seed
  private readonly forms: THREE.InstancedBufferAttribute; // start radius, speed, stroke width, arc
  private readonly geometry: THREE.InstancedBufferGeometry;
  private next: number;
  private emptyAt: number; // time the last one is gone

  public readonly mesh: THREE.Mesh;

  public constructor(material: THREE.Material) {
    this.places = FoamDecals.createAttribute();
    this.lives = FoamDecals.createAttribute();
    this.forms = FoamDecals.createAttribute();
    for (let i = 0; i < WATER_FOAM.maxDecals; i++)
      this.lives.setXYZW(i, -10, 1, 0, 0);
    this.geometry = this.createGeometry();
    this.mesh = new THREE.Mesh(this.geometry, material);
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.next = 0;
    this.emptyAt = -Infinity;
  }

  public place(x: number, z: number, yaw: number, half: number): void {
    this.places.setXYZW(this.next, x, z, yaw, half);
    this.places.needsUpdate = true;
  }

  public form(radius: number, speed: number, width: number, arc: number): void {
    this.forms.setXYZW(this.next, radius, speed, width, arc);
    this.forms.needsUpdate = true;
  }

  public start(birth: number, life: number, kind: number): void {
    this.lives.setXYZW(this.next, birth, life, kind, Math.random());
    this.lives.needsUpdate = true;
    this.next = (this.next + 1) % WATER_FOAM.maxDecals;
    this.emptyAt = Math.max(this.emptyAt, birth + life);
  }

  public update(time: number): void {
    this.mesh.visible = time < this.emptyAt;
  }

  public destroy(): void {
    this.geometry.dispose();
    this.mesh.removeFromParent();
  }

  private createGeometry(): THREE.InstancedBufferGeometry {
    const plane = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.setIndex(plane.index);
    geometry.setAttribute('position', plane.getAttribute('position'));
    geometry.setAttribute('aPlace', this.places);
    geometry.setAttribute('aLife', this.lives);
    geometry.setAttribute('aForm', this.forms);
    geometry.instanceCount = WATER_FOAM.maxDecals;
    return geometry;
  }

  private static createAttribute(): THREE.InstancedBufferAttribute {
    const attribute = new THREE.InstancedBufferAttribute(
      new Float32Array(WATER_FOAM.maxDecals * 4),
      4,
    );
    attribute.setUsage(THREE.DynamicDrawUsage);
    return attribute;
  }
}
