import * as THREE from 'three';
import { LOADER_LEAVES, MAIN_LOADER } from '../../Config/loader';
import leafFragment from '../../Shaders/Loader/leaf.frag';
import leafVertex from '../../Shaders/Loader/leaf.vert';
import type { LoaderLeaf } from '../../Types/loader';

interface LeafLayer {
  readonly mesh: THREE.InstancedMesh;
  readonly rect: THREE.InstancedBufferAttribute;
  readonly look: THREE.InstancedBufferAttribute;
  readonly members: number[]; // leaf indices, sorted far to near each frame
}

export default class LoaderLeaves {
  private static readonly LAYER_ORDERS = [-40, 10, 30]; // behind the far fog, middle, over everything
  private static readonly FAR_Z = -40; // px, leaves behind this sit in the far layer
  private static readonly NEAR_Z = 60; // px, leaves in front of this sit in the near layer
  private static readonly PHASE_STEP = 1.9; // rad between leaves
  private static readonly THICKNESS = 40; // px of bend depth at size 1

  private readonly geometry: THREE.PlaneGeometry;
  private readonly material: THREE.ShaderMaterial;
  private readonly layers: LeafLayer[];
  private readonly depths: Float32Array; // view-space z per leaf
  private readonly dummy: THREE.Object3D;
  private readonly point: THREE.Vector3;

  public constructor(
    map: THREE.Texture,
    time: THREE.IUniform<number>,
    season: Record<string, THREE.IUniform>,
    count: number,
  ) {
    this.geometry = new THREE.PlaneGeometry(1, 1, 8, 4);
    this.material = new THREE.ShaderMaterial({
      uniforms: { uMap: { value: map }, uTime: time, ...season },
      vertexShader: leafVertex,
      fragmentShader: leafFragment,
      side: THREE.DoubleSide,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      forceSinglePass: true,
    });
    this.depths = new Float32Array(LOADER_LEAVES.length);
    this.dummy = new THREE.Object3D();
    this.point = new THREE.Vector3();
    this.layers = LoaderLeaves.LAYER_ORDERS.map((order) =>
      this.createLayer(order),
    );
    this.setCount(count);
  }

  public get meshes(): THREE.InstancedMesh[] {
    return this.layers.map((layer) => layer.mesh);
  }

  public setCount(count: number): void {
    for (const layer of this.layers) layer.members.length = 0;
    for (let i = 0; i < Math.min(count, LOADER_LEAVES.length); i++) {
      const leaf = LOADER_LEAVES[i];
      if (leaf) this.layerOf(leaf).members.push(i);
    }
    for (const layer of this.layers) layer.mesh.count = layer.members.length;
  }

  public update(
    time: number,
    width: number,
    height: number,
    scale: number,
    camera: THREE.Camera,
  ): void {
    const size = Math.max(scale, 0.6);
    for (const layer of this.layers) {
      for (const index of layer.members) {
        const leaf = LOADER_LEAVES[index];
        if (!leaf) continue;
        this.place(leaf, time, width, height, this.point);
        this.depths[index] = this.point.applyMatrix4(
          camera.matrixWorldInverse,
        ).z;
      }
      layer.members.sort(this.farFirst);
      for (let slot = 0; slot < layer.members.length; slot++) {
        const index = layer.members[slot] ?? 0;
        this.writeLeaf(layer, slot, index, time, width, height, size);
      }
      layer.mesh.instanceMatrix.needsUpdate = true;
      layer.rect.needsUpdate = true;
      layer.look.needsUpdate = true;
    }
  }

  public destroy(): void {
    for (const layer of this.layers) {
      layer.mesh.removeFromParent();
      layer.mesh.geometry.dispose();
      layer.mesh.dispose();
    }
    this.geometry.dispose();
    this.material.dispose();
  }

  private createLayer(order: number): LeafLayer {
    const total = LOADER_LEAVES.length;
    const geometry = this.geometry.clone();
    const rect = new THREE.InstancedBufferAttribute(
      new Float32Array(total * 4),
      4,
    );
    const look = new THREE.InstancedBufferAttribute(
      new Float32Array(total * 3),
      3,
    );
    rect.setUsage(THREE.DynamicDrawUsage);
    look.setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('aRect', rect);
    geometry.setAttribute('aLook', look);
    const mesh = new THREE.InstancedMesh(geometry, this.material, total);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.renderOrder = order;
    return { mesh, rect, look, members: [] };
  }

  private layerOf(leaf: LoaderLeaf): LeafLayer {
    const index =
      leaf.z < LoaderLeaves.FAR_Z ? 0 : leaf.z > LoaderLeaves.NEAR_Z ? 2 : 1;
    const layer = this.layers[index];
    if (!layer) throw new Error('Leaf layer missing');
    return layer;
  }

  private place(
    leaf: LoaderLeaf,
    time: number,
    width: number,
    height: number,
    out: THREE.Vector3,
  ): void {
    const reach = (MAIN_LOADER.depth - leaf.z) / MAIN_LOADER.depth;
    const sway =
      (Math.sin(time * 0.7 + leaf.phase) - Math.sin(leaf.phase)) * 0.028;
    const x =
      ((((leaf.x + time * leaf.drift + sway + 0.1) % 1.2) + 1.2) % 1.2) - 0.1;
    const y = ((leaf.y + time * leaf.fall + 0.1) % 1.2) - 0.1;
    out.set((x - 0.5) * width * reach, (0.5 - y) * height * reach, leaf.z);
  }

  private writeLeaf(
    layer: LeafLayer,
    slot: number,
    index: number,
    time: number,
    width: number,
    height: number,
    size: number,
  ): void {
    const leaf = LOADER_LEAVES[index];
    if (!leaf) return;
    const { atlas, sprites } = MAIN_LOADER;
    const scale = size * leaf.size;
    const sprite = sprites[leaf.sprite];
    this.place(leaf, time, width, height, this.dummy.position);
    this.dummy.rotation.set(
      Math.sin(time * leaf.spin) * 0.9,
      Math.sin(time * leaf.spin * 0.8 + leaf.phase) *
        Math.min(1, time * 0.4) *
        1.1,
      leaf.tilt + Math.sin(time * 0.55) * 0.8,
    );
    this.dummy.scale.set(
      sprite[0] * scale,
      sprite[1] * scale,
      LoaderLeaves.THICKNESS * scale,
    );
    this.dummy.updateMatrix();
    layer.mesh.setMatrixAt(slot, this.dummy.matrix);
    const [left, top, w, h] = atlas.rects[leaf.sprite];
    layer.rect.setXYZW(
      slot,
      left / atlas.width,
      1 - (top + h) / atlas.height,
      w / atlas.width,
      h / atlas.height,
    );
    const haze = leaf.z < -150 ? 0.45 : leaf.z < -40 ? 0.2 : 0;
    const opacity = leaf.z < -150 ? 0.7 : 1;
    layer.look.setXYZ(slot, haze, opacity, index * LoaderLeaves.PHASE_STEP);
  }

  private readonly farFirst = (a: number, b: number): number =>
    (this.depths[a] ?? 0) - (this.depths[b] ?? 0) || a - b;
}
