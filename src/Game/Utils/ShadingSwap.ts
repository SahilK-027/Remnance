import * as THREE from 'three';
import {
  convert,
  isLit,
  kindOf,
  type LitMaterial,
  type Shading,
} from './shading';

export default class ShadingSwap {
  private readonly originals: Map<
    THREE.Mesh,
    THREE.Material | THREE.Material[]
  >;
  private readonly converted: Map<LitMaterial, Map<Shading, LitMaterial>>;

  public readonly initial: Shading; // kind of the first lit material found

  public constructor(roots: THREE.Object3D | readonly THREE.Object3D[]) {
    this.originals = new Map();
    this.converted = new Map();
    const list: readonly THREE.Object3D[] =
      roots instanceof THREE.Object3D ? [roots] : roots;
    for (const root of list) {
      root.traverse((child) => {
        if (child instanceof THREE.Mesh) {
          const mesh = child as THREE.Mesh;
          this.originals.set(mesh, mesh.material);
        }
      });
    }
    const lit = [...this.originals.values()].flat().find(isLit);
    this.initial = lit ? kindOf(lit) : 'lambert';
  }

  public apply(shading: Shading): void {
    for (const [mesh, original] of this.originals) {
      mesh.material = Array.isArray(original)
        ? original.map((material) => this.pick(material, shading))
        : this.pick(original, shading);
    }
  }

  public reset(): void {
    for (const [mesh, original] of this.originals) mesh.material = original;
  }

  public destroy(): void {
    this.reset();
    for (const byShading of this.converted.values()) {
      for (const material of byShading.values()) material.dispose();
    }
    this.converted.clear();
    this.originals.clear();
  }

  private pick(material: THREE.Material, shading: Shading): THREE.Material {
    if (!isLit(material) || kindOf(material) === shading) return material;
    let byShading = this.converted.get(material);
    if (!byShading) {
      byShading = new Map();
      this.converted.set(material, byShading);
    }
    let result = byShading.get(shading);
    if (!result) {
      result = convert(material, shading);
      byShading.set(shading, result);
    }
    return result;
  }
}
