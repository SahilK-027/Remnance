import * as THREE from 'three';
import { LAYERS } from '../../../Config/layers';
import { LILIES } from '../../../Config/lilies';
import { LILY_FIELD } from '../../../Config/placement';
import { WATER } from '../../../Config/water';
import floatFlower from '../../../Shaders/Patches/LilyFloat/flower.glsl';
import floatPad from '../../../Shaders/Patches/LilyFloat/pad.glsl';
import floatVertexPars from '../../../Shaders/Patches/LilyFloat/vertexPars.glsl';
import type {
  LiliesParams,
  LiliesSetup,
  LilyKindParams,
  LilyUniforms,
} from '../../../Types/lilies';
import type { PlacementSet } from '../../../Types/placement';
import ClusterMembers from '../Placement/ClusterMembers';
import ClusterStreaming from '../Placement/ClusterStreaming';
import InstanceBatch from '../Placement/InstanceBatch';
import { collectMeshes } from '../Placement/modelGeometry';

export default class Lilies {
  private static readonly MATRIX_SIZE = 16;
  private static readonly ANIMATION_ATTRIBUTES = [
    'aFrequency',
    'aAmplitude',
    'aPhase',
  ] as const;
  private static readonly ANIMATION_FIELDS = [
    LILY_FIELD.frequency,
    LILY_FIELD.amplitude,
    LILY_FIELD.phase,
  ] as const;

  private readonly time: THREE.IUniform<number>;
  private readonly playerPosition: THREE.IUniform<THREE.Vector3>;
  private readonly padUniforms: LilyUniforms;
  private readonly flowerUniforms: LilyUniforms;
  private readonly pads: InstanceBatch;
  private readonly flowers: InstanceBatch;
  private readonly padMask: THREE.InstancedMesh; // white cut for the toon ripple mask
  private readonly flowerMask: THREE.InstancedMesh;
  private readonly padRows: Float32Array;
  private readonly flowerRows: Float32Array;
  private readonly fieldCount: number;
  private readonly padMembers: ClusterMembers;
  private readonly flowerMembers: ClusterMembers;
  private readonly streaming: ClusterStreaming;

  public readonly params: LiliesParams;
  public readonly group: THREE.Group;

  public constructor(setup: LiliesSetup) {
    const { padPlacement, flowerPlacement } = setup;
    const centers = setup.clusters.types[0] ?? new Float32Array();
    const clusterCount = centers.length / 2;
    this.params = Lilies.defaultParams();
    this.time = { value: 0 };
    this.playerPosition = { value: new THREE.Vector3() };
    this.padUniforms = this.createUniforms();
    this.flowerUniforms = this.createUniforms();
    this.fieldCount = padPlacement.fieldCount;
    this.padRows = padPlacement.types[0] ?? new Float32Array();
    this.flowerRows = flowerPlacement.types[0] ?? new Float32Array();
    this.pads = this.createPads(setup);
    this.flowers = this.createFlowers(setup);
    this.padMask = this.createMask(
      this.pads,
      this.padUniforms,
      floatPad,
      'lilyPadMask',
    );
    this.flowerMask = this.createMask(
      this.flowers,
      this.flowerUniforms,
      floatFlower,
      'lilyFlowerMask',
    );
    this.padMembers = Lilies.members(padPlacement, clusterCount);
    this.flowerMembers = Lilies.members(flowerPlacement, clusterCount);
    this.streaming = new ClusterStreaming({
      centers,
      cellSize: LILIES.gridCellSize,
      unloadMargin: LILIES.unloadMargin,
      minMove: LILIES.minMove,
      onLoad: this.loadCluster,
      onUnload: this.unloadCluster,
    });
    this.group = new THREE.Group();
    this.group.add(
      this.pads.mesh,
      this.flowers.mesh,
      this.padMask,
      this.flowerMask,
    );
    this.applyParams();
  }

  public get padMesh(): THREE.Object3D {
    return this.pads.mesh;
  }

  public get flowerMesh(): THREE.Object3D {
    return this.flowers.mesh;
  }

  public get rippleMasks(): readonly THREE.InstancedMesh[] {
    return [this.padMask, this.flowerMask];
  }

  public get clusterCount(): number {
    return this.streaming.count;
  }

  public get loadedClusterCount(): number {
    return this.streaming.loadedClusters.length;
  }

  public get drawnPadCount(): number {
    return this.pads.activeCount;
  }

  public get drawnFlowerCount(): number {
    return this.flowers.activeCount;
  }

  public applyParams(): void {
    Lilies.applyKind(this.padUniforms, this.params.pads);
    Lilies.applyKind(this.flowerUniforms, this.params.flowers);
    this.streaming.refresh();
  }

  public resetParams(): void {
    const defaults = Lilies.defaultParams();
    this.params.activeRadius = defaults.activeRadius;
    Object.assign(this.params.pads, defaults.pads);
    Object.assign(this.params.flowers, defaults.flowers);
    this.applyParams();
  }

  public update(focus: THREE.Vector3, delta: number): void {
    this.time.value += delta;
    this.playerPosition.value.copy(focus);

    const { activeRadius } = this.params;
    if (!this.streaming.update(focus.x, focus.z, activeRadius)) return;
    this.pads.flush();
    this.flowers.flush();
    this.padMask.count = this.pads.mesh.count;
    this.flowerMask.count = this.flowers.mesh.count;
  }

  public destroy(): void {
    for (const batch of [this.pads, this.flowers]) {
      batch.mesh.geometry.dispose();
      (batch.mesh.material as THREE.Material).dispose();
      batch.destroy();
    }
    for (const mask of [this.padMask, this.flowerMask]) {
      (mask.material as THREE.Material).dispose();
    }
    this.group.removeFromParent();
  }

  private readonly loadCluster = (cluster: number): void => {
    this.padMembers.forEachInstance(cluster, (instance) => {
      this.loadInstance(this.pads, this.padRows, instance);
    });
    this.flowerMembers.forEachInstance(cluster, (instance) => {
      this.loadInstance(this.flowers, this.flowerRows, instance);
    });
  };

  private readonly unloadCluster = (cluster: number): void => {
    this.padMembers.forEachInstance(cluster, (instance) => {
      this.pads.unload(instance);
    });
    this.flowerMembers.forEachInstance(cluster, (instance) => {
      this.flowers.unload(instance);
    });
  };

  private loadInstance(
    batch: InstanceBatch,
    rows: Float32Array,
    instance: number,
  ): void {
    batch.load(instance);
    Lilies.ANIMATION_FIELDS.forEach((field, attribute) => {
      batch.setValue(
        instance,
        attribute,
        rows[instance * this.fieldCount + field] ?? 0,
      );
    });
  }

  private createPads({ padModel }: LiliesSetup): InstanceBatch {
    const source = Lilies.firstMesh(padModel);
    const sourceMaterial = source.material as THREE.MeshStandardMaterial;
    const material = new THREE.MeshLambertMaterial({
      map: sourceMaterial.map,
      color: LILIES.pads.color,
      side: THREE.FrontSide,
    });
    this.patch(material, this.padUniforms, floatPad, 'lilyPad');
    return this.createBatch(
      source.geometry.clone(),
      material,
      this.padRows,
      LILIES.pads.surfaceOffset,
    );
  }

  private createFlowers({ flowerModel }: LiliesSetup): InstanceBatch {
    const source = Lilies.firstMesh(flowerModel);
    const material = new THREE.MeshLambertMaterial({
      vertexColors: true,
      side: THREE.FrontSide,
    });
    this.patch(material, this.flowerUniforms, floatFlower, 'lilyFlower');
    return this.createBatch(
      source.geometry.clone(),
      material,
      this.flowerRows,
      LILIES.flowers.surfaceOffset,
    );
  }

  private createBatch(
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    rows: Float32Array,
    surfaceOffset: number,
  ): InstanceBatch {
    const matrices = this.matrices(rows, WATER.level + surfaceOffset);
    const batch = new InstanceBatch(
      geometry,
      material,
      matrices,
      Lilies.ANIMATION_ATTRIBUTES,
    );
    batch.mesh.castShadow = false;
    batch.mesh.receiveShadow = true;
    return batch;
  }

  private createMask(
    batch: InstanceBatch,
    uniforms: LilyUniforms,
    vertex: string,
    cacheKey: string,
  ): THREE.InstancedMesh {
    const material = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      fog: false,
      side: THREE.DoubleSide,
    });
    this.patch(material, uniforms, vertex, cacheKey);
    const mask = new THREE.InstancedMesh(batch.mesh.geometry, material, 0);
    mask.instanceMatrix = batch.mesh.instanceMatrix;
    mask.frustumCulled = false;
    mask.layers.set(LAYERS.ripple);
    return mask;
  }

  private patch(
    material: THREE.Material,
    uniforms: LilyUniforms,
    vertex: string,
    cacheKey: string,
  ): void {
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>\n${floatVertexPars}`)
        .replace('#include <project_vertex>', vertex);
    };
    material.customProgramCacheKey = () => cacheKey;
  }

  private matrices(rows: Float32Array, height: number): Float32Array {
    const count = rows.length / this.fieldCount;
    const matrices = new Float32Array(count * Lilies.MATRIX_SIZE);
    const matrix = new THREE.Matrix4();
    const position = new THREE.Vector3();
    const rotation = new THREE.Quaternion();
    const scale = new THREE.Vector3();
    const up = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i < count; i++) {
      const row = i * this.fieldCount;
      position.set(
        rows[row + LILY_FIELD.x] ?? 0,
        height,
        rows[row + LILY_FIELD.z] ?? 0,
      );
      rotation.setFromAxisAngle(up, rows[row + LILY_FIELD.yaw] ?? 0);
      scale.setScalar(rows[row + LILY_FIELD.scale] ?? 1);
      matrix.compose(position, rotation, scale);
      matrix.toArray(matrices, i * Lilies.MATRIX_SIZE);
    }
    return matrices;
  }

  private createUniforms(): LilyUniforms {
    return {
      uTime: this.time,
      uPlayerPosition: this.playerPosition,
      uInteractRadius: { value: 0 },
      uMaxPush: { value: 0 },
    };
  }

  private static applyKind(
    uniforms: LilyUniforms,
    params: LilyKindParams,
  ): void {
    uniforms.uInteractRadius.value = params.pushRadius;
    uniforms.uMaxPush.value = params.maxPush;
  }

  private static members(
    placement: PlacementSet,
    clusterCount: number,
  ): ClusterMembers {
    return new ClusterMembers(placement, clusterCount, LILY_FIELD.cluster);
  }

  private static firstMesh(model: LiliesSetup['padModel']): THREE.Mesh {
    const [mesh] = collectMeshes(model);
    if (!mesh) throw new Error('Lily model has no mesh');
    return mesh;
  }

  private static defaultParams(): LiliesParams {
    const { pads, flowers } = LILIES;
    return {
      activeRadius: LILIES.activeRadius,
      pads: { pushRadius: pads.pushRadius, maxPush: pads.maxPush },
      flowers: { pushRadius: flowers.pushRadius, maxPush: flowers.maxPush },
    };
  }
}
