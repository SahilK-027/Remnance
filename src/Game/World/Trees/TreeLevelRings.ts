import * as THREE from 'three';
import { TREES } from '../../../Config/trees';

export default class TreeLevelRings {
  private static readonly SEGMENTS = 96;

  private readonly rings: THREE.Mesh<
    THREE.RingGeometry,
    THREE.MeshBasicMaterial
  >[];
  private readonly radii: number[]; // m, radius each ring was built at

  public readonly group: THREE.Group;

  public constructor() {
    this.rings = [];
    this.radii = [];
    this.group = new THREE.Group();
    this.group.visible = false;
  }

  public show(show: boolean): void {
    this.group.visible = show;
  }

  public update(x: number, z: number, radii: readonly number[]): void {
    if (!this.group.visible) return;

    this.group.position.set(x, 0, z);
    radii.forEach((radius, index) => {
      if (this.radii[index] !== radius) this.setRing(index, radius);
    });
  }

  public destroy(): void {
    for (const ring of this.rings) {
      ring.geometry.dispose();
      ring.material.dispose();
    }
    this.group.removeFromParent();
  }

  private setRing(index: number, radius: number): void {
    const { colors, halfWidth, height, opacity } = TREES.levelRings;
    const geometry = new THREE.RingGeometry(
      radius - halfWidth,
      radius + halfWidth,
      TreeLevelRings.SEGMENTS,
    );
    geometry.rotateX(-Math.PI / 2);
    this.radii[index] = radius;

    const existing = this.rings[index];
    if (existing) {
      existing.geometry.dispose();
      existing.geometry = geometry;
      return;
    }
    const ring = new THREE.Mesh(
      geometry,
      new THREE.MeshBasicMaterial({
        color: colors[index] ?? 0xffffff,
        transparent: true,
        opacity,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    ring.position.y = height;
    ring.renderOrder = 999;
    this.rings[index] = ring;
    this.group.add(ring);
  }
}
