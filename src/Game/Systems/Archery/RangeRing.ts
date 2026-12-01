import * as THREE from 'three';
import type HeightField from '../../World/Terrain/HeightField';

export default class RangeRing {
  private static readonly POINTS = 128;
  private static readonly LIFT = 0.15; // m above the ground
  private static readonly COLOR = 0xff4444;
  private static readonly OPACITY = 0.85;

  private readonly geometry: THREE.BufferGeometry;
  private readonly material: THREE.LineBasicMaterial;
  private readonly positions: THREE.BufferAttribute;

  public readonly line: THREE.LineLoop;

  public constructor() {
    this.positions = new THREE.BufferAttribute(
      new Float32Array(RangeRing.POINTS * 3),
      3,
    );
    this.geometry = new THREE.BufferGeometry();
    this.geometry.setAttribute('position', this.positions);
    this.material = new THREE.LineBasicMaterial({
      color: RangeRing.COLOR,
      transparent: true,
      opacity: RangeRing.OPACITY,
      fog: false,
    });
    this.line = new THREE.LineLoop(this.geometry, this.material);
    this.line.frustumCulled = false;
  }

  public update(
    centre: THREE.Vector3,
    radius: number,
    heightField: HeightField,
  ): void {
    for (let i = 0; i < RangeRing.POINTS; i++) {
      const angle = (i / RangeRing.POINTS) * Math.PI * 2;
      const x = centre.x + Math.cos(angle) * radius;
      const z = centre.z + Math.sin(angle) * radius;
      this.positions.setXYZ(
        i,
        x,
        heightField.getHeight(x, z) + RangeRing.LIFT,
        z,
      );
    }
    this.positions.needsUpdate = true;
  }

  public destroy(): void {
    this.line.removeFromParent();
    this.geometry.dispose();
    this.material.dispose();
  }
}
