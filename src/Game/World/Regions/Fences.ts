import * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { LAYERS } from '../../../Config/layers';
import { REGIONS } from '../../../Config/regions';
import { WATER } from '../../../Config/water';
import type { FencesParams } from '../../../Types/regions';
import type Regions from '../../Sim/Regions/Regions';
import Scatter from '../Placement/Scatter';
import type HeightField from '../Terrain/HeightField';

export default class Fences {
  private static readonly MATRIX_SIZE = 16;

  private readonly geometry: THREE.BufferGeometry;
  private readonly material: THREE.Material;
  private readonly matrices: Float32Array; // 16 per fence
  private readonly positions: Float32Array; // x, z per fence
  private readonly pairs: Uint8Array; // segment pair index per fence
  private readonly removedPairs: Set<number>;
  private scatter: Scatter;
  private lastX: number;
  private lastZ: number;

  public readonly params: FencesParams;
  public readonly group: THREE.Group;

  public constructor(
    regions: Regions,
    heightField: HeightField,
    model: GLTF,
    openPairs: ReadonlySet<string>,
  ) {
    const mesh = Fences.findMesh(model);
    this.geometry = mesh.geometry;
    this.material = Fences.createMaterial(mesh.material);
    this.params = { activeRadius: REGIONS.fences.scatter.activeRadius };
    this.group = new THREE.Group();
    this.removedPairs = new Set(
      regions.pairs.flatMap((pair, index) =>
        openPairs.has(pair.key) ? [index] : [],
      ),
    );
    this.lastX = 0;
    this.lastZ = 0;

    const placed = this.place(regions, heightField);
    this.matrices = placed.matrices;
    this.positions = placed.positions;
    this.pairs = placed.pairs;
    this.scatter = this.createScatter();
  }

  public get totalCount(): number {
    return this.scatter.totalCount;
  }

  public get activeCount(): number {
    return this.scatter.activeCount;
  }

  public removePair(pairIndex: number): void {
    if (this.removedPairs.has(pairIndex)) return;
    this.removedPairs.add(pairIndex);
    this.rebuild();
  }

  public applyParams(): void {
    this.scatter.setActiveRadius(this.params.activeRadius);
  }

  public resetParams(): void {
    this.params.activeRadius = REGIONS.fences.scatter.activeRadius;
    this.applyParams();
  }

  public update(position: THREE.Vector3): void {
    this.lastX = position.x;
    this.lastZ = position.z;
    this.scatter.update(position.x, position.z);
  }

  public destroy(): void {
    this.scatter.destroy();
    this.material.dispose();
    this.group.removeFromParent();
  }

  private rebuild(): void {
    this.scatter.destroy();
    this.group.clear();
    this.scatter = this.createScatter();
    this.applyParams();
    this.scatter.update(this.lastX, this.lastZ);
  }

  private createScatter(): Scatter {
    const kept: number[] = [];
    for (let i = 0; i < this.pairs.length; i++) {
      if (!this.removedPairs.has(this.pairs[i] ?? 0)) kept.push(i);
    }
    const matrices = new Float32Array(kept.length * Fences.MATRIX_SIZE);
    const positions = new Float32Array(kept.length * 2);
    kept.forEach((fence, slot) => {
      matrices.set(
        this.matrices.subarray(
          fence * Fences.MATRIX_SIZE,
          (fence + 1) * Fences.MATRIX_SIZE,
        ),
        slot * Fences.MATRIX_SIZE,
      );
      positions[slot * 2] = this.positions[fence * 2] ?? 0;
      positions[slot * 2 + 1] = this.positions[fence * 2 + 1] ?? 0;
    });
    const scatter = new Scatter(
      [
        {
          geometry: this.geometry,
          material: this.material,
          matrices,
          positions,
        },
      ],
      { ...REGIONS.fences.scatter, activeRadius: this.params.activeRadius },
    );
    for (const mesh of scatter.meshes) {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.layers.enable(LAYERS.reflection);
      this.group.add(mesh);
    }
    return scatter;
  }

  private place(
    regions: Regions,
    heightField: HeightField,
  ): { matrices: Float32Array; positions: Float32Array; pairs: Uint8Array } {
    const { height, sink, waterClamp, minLength } = REGIONS.fences;
    this.geometry.computeBoundingBox();
    const box = this.geometry.boundingBox ?? new THREE.Box3();
    const nativeLength = box.max.x - box.min.x;
    const scaleY = height / (box.max.y - box.min.y);
    const clamp = WATER.level - waterClamp;
    const { ends, pairs: segmentPairs, count } = regions.segments;

    const matrices: number[] = [];
    const positions: number[] = [];
    const pairs: number[] = [];
    const matrix = new THREE.Matrix4();
    const rotation = new THREE.Quaternion();
    const euler = new THREE.Euler();
    const position = new THREE.Vector3();
    const scale = new THREE.Vector3();
    for (let i = 0; i < count; i++) {
      const pair = segmentPairs[i] ?? REGIONS.mixedPair;
      if (pair === REGIONS.outerPair) continue;
      const x1 = ends[i * 4] ?? 0;
      const z1 = ends[i * 4 + 1] ?? 0;
      const x2 = ends[i * 4 + 2] ?? 0;
      const z2 = ends[i * 4 + 3] ?? 0;
      const dx = x2 - x1;
      const dz = z2 - z1;
      const length = Math.hypot(dx, dz);
      if (length < minLength) continue;

      const y1 = Math.max(heightField.getHeight(x1, z1), clamp);
      const y2 = Math.max(heightField.getHeight(x2, z2), clamp);
      const x = (x1 + x2) / 2;
      const z = (z1 + z2) / 2;
      euler.set(0, Math.atan2(-dz, dx), Math.atan2(y2 - y1, length), 'YZX');
      rotation.setFromEuler(euler);
      position.set(x, (y1 + y2) / 2 - box.min.y * scaleY - sink, z);
      scale.set(length / nativeLength, scaleY, scaleY);
      matrix.compose(position, rotation, scale);
      matrices.push(...matrix.elements);
      positions.push(x, z);
      pairs.push(pair);
    }
    return {
      matrices: Float32Array.from(matrices),
      positions: Float32Array.from(positions),
      pairs: Uint8Array.from(pairs),
    };
  }

  private static createMaterial(
    source: THREE.Material | THREE.Material[],
  ): THREE.Material {
    const material = (Array.isArray(source) ? source[0] : source)?.clone();
    if (!material) throw new Error('Fence model has no material');
    material.side = THREE.DoubleSide;
    return material;
  }

  private static findMesh(model: GLTF): THREE.Mesh {
    const meshes: THREE.Mesh[] = [];
    model.scene.traverse((child) => {
      if (child instanceof THREE.Mesh) meshes.push(child as THREE.Mesh);
    });
    const mesh = meshes[0];
    if (!mesh) throw new Error('Fence model has no mesh');
    return mesh;
  }
}
