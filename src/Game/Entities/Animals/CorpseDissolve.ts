import * as THREE from 'three';
import PickupDissolve from '../../Systems/Pickups/PickupDissolve';

export default class CorpseDissolve<Body> {
  private static readonly MARGIN = 0.05; // m the cut starts below and ends above the body

  private readonly dissolve: PickupDissolve;
  private readonly patched: Map<THREE.Material, THREE.Material>; // shared skin → its dissolving copy
  private readonly swapped: Map<THREE.Mesh, THREE.Material | THREE.Material[]>; // mesh → material it had
  private readonly bounds: THREE.Box3;
  private owner: Body | null; // the body being dissolved, null while idle

  public constructor() {
    this.dissolve = new PickupDissolve();
    this.dissolve.instance = -1;
    this.patched = new Map();
    this.swapped = new Map();
    this.bounds = new THREE.Box3();
    this.owner = null;
  }

  public get body(): Body | null {
    return this.owner;
  }

  public startOn(
    owner: Body,
    holder: THREE.Object3D,
    meshes: readonly THREE.Mesh[],
  ): void {
    holder.updateMatrixWorld(true);
    const bounds = this.bounds.setFromObject(holder, true);
    this.start(
      owner,
      meshes,
      bounds.min.y - CorpseDissolve.MARGIN,
      bounds.max.y + CorpseDissolve.MARGIN,
    );
  }

  public start(
    owner: Body,
    meshes: readonly THREE.Mesh[],
    bottom: number,
    top: number,
  ): void {
    this.owner = owner;
    for (const mesh of meshes) {
      this.swapped.set(mesh, mesh.material);
      mesh.material = Array.isArray(mesh.material)
        ? mesh.material.map((material) => this.patch(material))
        : this.patch(mesh.material);
    }
    this.dissolve.start(bottom, top);
  }

  public prime(meshes: readonly THREE.Mesh[]): void {
    for (const mesh of meshes) {
      this.swapped.set(mesh, mesh.material);
      mesh.material = Array.isArray(mesh.material)
        ? mesh.material.map((material) => this.patch(material))
        : this.patch(mesh.material);
    }
  }

  public update(delta: number): boolean {
    return this.dissolve.update(delta);
  }

  public stop(): void {
    for (const [mesh, material] of this.swapped) mesh.material = material;
    this.swapped.clear();
    this.dissolve.stop();
    this.owner = null;
  }

  public destroy(): void {
    this.stop();
    for (const material of this.patched.values()) material.dispose();
    this.patched.clear();
  }

  private patch(material: THREE.Material): THREE.Material {
    let copy = this.patched.get(material);
    if (copy) return copy;
    copy = material.clone();
    const key = material.customProgramCacheKey();
    copy.onBeforeCompile = (shader, renderer) => {
      material.onBeforeCompile(shader, renderer);
      this.dissolve.patch(shader);
    };
    copy.customProgramCacheKey = () => `${key}_dissolve`;
    this.patched.set(material, copy);
    return copy;
  }
}
