import * as THREE from 'three';
import { FLOWERS } from '../../../Config/flowers';
import { PLACEMENT_FIELD } from '../../../Config/placement';
import { WIND } from '../../../Config/wind';
import windVertex from '../../../Shaders/Patches/FlowerWind/vertex.glsl';
import windVertexPars from '../../../Shaders/Patches/FlowerWind/vertexPars.glsl';
import type { BurnUniforms } from '../../../Types/fire';
import type {
  FlowersParams,
  FlowersSetup,
  FlowerTypeSetup,
  FlowerWindUniforms,
} from '../../../Types/flowers';
import type { WindState } from '../../../Types/wind';
import ClusterMembers from '../Placement/ClusterMembers';
import ClusterStreaming from '../Placement/ClusterStreaming';
import InstanceBatch from '../Placement/InstanceBatch';
import type InstanceView from '../Placement/InstanceView';
import { collectMeshes, mergeCentered } from '../Placement/modelGeometry';
import { placementMatrices } from '../Placement/placementMatrices';

export default class Flowers {
  private readonly uniforms: FlowerWindUniforms;
  private readonly strengthUniforms: THREE.IUniform<number>[];
  private readonly materials: THREE.MeshLambertMaterial[][];
  private readonly batches: InstanceBatch[];
  private readonly members: ClusterMembers;
  private readonly streaming: ClusterStreaming;
  private windTime: number;
  private isShowingFar: boolean; // in the boat opening

  public readonly params: FlowersParams;
  public readonly group: THREE.Group;

  public constructor({ types, placement, clusters, burn }: FlowersSetup) {
    const centers = clusters.types[0] ?? new Float32Array();
    this.params = Flowers.defaultParams();
    this.uniforms = Flowers.createUniforms(burn);
    this.strengthUniforms = types.map(() => ({ value: 0 }));
    this.materials = [];
    this.batches = types.map((type, index) =>
      this.createBatch(type, index, placement),
    );
    this.members = new ClusterMembers(
      placement,
      centers.length / 2,
      PLACEMENT_FIELD.cluster,
    );
    this.streaming = new ClusterStreaming({
      centers,
      cellSize: FLOWERS.gridCellSize,
      unloadMargin: FLOWERS.unloadMargin,
      minMove: FLOWERS.minMove,
      onLoad: this.loadCluster,
      onUnload: this.unloadCluster,
    });
    this.windTime = 0;
    this.isShowingFar = false;
    this.group = new THREE.Group();
    for (const batch of this.batches) this.group.add(batch.mesh);
    this.applyParams();
  }

  public get clusterCount(): number {
    return this.streaming.count;
  }

  public get loadedClusterCount(): number {
    return this.streaming.loadedClusters.length;
  }

  public get totalCount(): number {
    return this.batches.reduce((sum, batch) => sum + batch.totalCount, 0);
  }

  public get drawnCount(): number {
    return this.batches.reduce((sum, batch) => sum + batch.activeCount, 0);
  }

  public showFar(isShowingFar: boolean): void {
    this.isShowingFar = isShowingFar;
    this.streaming.refresh();
  }

  public applyParams(): void {
    this.strengthUniforms.forEach((uniform, type) => {
      uniform.value = this.params.windStrengthMults[type] ?? 0;
    });
    this.streaming.refresh();
  }

  public resetParams(): void {
    const defaults = Flowers.defaultParams();
    this.params.activeRadius = defaults.activeRadius;
    this.params.windStrengthMults.splice(
      0,
      Infinity,
      ...defaults.windStrengthMults,
    );
    this.applyParams();
  }

  public prepareRender(view: InstanceView): void {
    for (const batch of this.batches) {
      batch.arrange(view, true);
      batch.flush();
    }
  }

  public update(focus: THREE.Vector3, delta: number, wind: WindState): void {
    this.windTime = (this.windTime + delta) % WIND.timeWrap;
    this.uniforms.uWindTime.value = this.windTime;
    this.uniforms.uWindStrength.value = wind.speed * FLOWERS.speedToAngle;
    this.uniforms.uWindDirection.value.copy(wind.direction);

    const reach = this.isShowingFar
      ? FLOWERS.farRadius
      : this.params.activeRadius;
    if (!this.streaming.update(focus.x, focus.z, reach)) return;
    for (const batch of this.batches) batch.flush();
  }

  public destroy(): void {
    for (const batch of this.batches) {
      batch.mesh.geometry.dispose();
      batch.destroy();
    }
    for (const material of this.materials.flat()) material.dispose();
    this.group.removeFromParent();
  }

  private readonly loadCluster = (cluster: number): void => {
    this.members.forEach(cluster, (type, instance) => {
      this.batches[type]?.load(instance);
    });
  };

  private readonly unloadCluster = (cluster: number): void => {
    this.members.forEach(cluster, (type, instance) => {
      this.batches[type]?.unload(instance);
    });
  };

  private createBatch(
    type: FlowerTypeSetup,
    index: number,
    placement: FlowersSetup['placement'],
  ): InstanceBatch {
    const meshes = collectMeshes(type.model);
    const maps = [...new Set(meshes.map((mesh) => Flowers.mapOf(mesh)))];
    const geometry = mergeCentered(
      meshes,
      meshes.map((mesh) => maps.indexOf(Flowers.mapOf(mesh))),
    );
    const size = new THREE.Vector3();
    geometry.boundingBox?.getSize(size);
    const halfHeight = size.y / 2;
    const strength = this.strengthUniforms[index] ?? { value: 0 };
    const materials = maps.map((map) =>
      this.createMaterial(map, halfHeight, strength),
    );
    this.materials.push(materials);

    const rows = placement.types[index] ?? new Float32Array();
    const matrices = placementMatrices(rows, placement.fieldCount, 0);
    return new InstanceBatch(geometry, materials, matrices);
  }

  private createMaterial(
    map: THREE.Texture | null,
    halfHeight: number,
    strength: THREE.IUniform<number>,
  ): THREE.MeshLambertMaterial {
    const material = new THREE.MeshLambertMaterial({
      map,
      side: THREE.FrontSide,
    });
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, this.uniforms, {
        uWindStrengthMult: strength,
        uFlowerHalfHeight: { value: halfHeight },
      });
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>\n${windVertexPars}`)
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>\n${windVertex}`,
        );
    };
    material.customProgramCacheKey = () => 'flowerWind';
    return material;
  }

  private static mapOf(mesh: THREE.Mesh): THREE.Texture | null {
    const material = mesh.material as THREE.MeshStandardMaterial;
    return material.map;
  }

  private static createUniforms(burn: BurnUniforms): FlowerWindUniforms {
    return {
      ...burn,
      uWindTime: { value: 0 },
      uWindStrength: { value: 0 },
      uWindDirection: { value: new THREE.Vector2(1, 0) },
    };
  }

  private static defaultParams(): FlowersParams {
    return {
      activeRadius: FLOWERS.activeRadius,
      windStrengthMults: FLOWERS.types.map((type) => type.windStrengthMult),
    };
  }
}
