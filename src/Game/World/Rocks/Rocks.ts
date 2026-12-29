import * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { ROCKS } from '../../../Config/rocks';
import type { PlacementSet, ScatterType } from '../../../Types/placement';
import type { RocksParams, RocksSetup } from '../../../Types/rocks';
import type InstanceView from '../Placement/InstanceView';
import {
  placementMatrices,
  placementPositions,
} from '../Placement/placementMatrices';
import Scatter from '../Placement/Scatter';
import RockColliders from './RockColliders';
import RockMoss from './RockMoss';

export default class Rocks {
  private readonly types: ScatterType[];
  private readonly scatter: Scatter;
  private readonly colliders: RockColliders;

  public readonly moss: RockMoss;
  public readonly params: RocksParams;
  public readonly group: THREE.Group;

  public constructor({
    models,
    texture,
    paintDark,
    paintLight,
    placement,
    physics,
    heightField,
  }: RocksSetup) {
    if (placement.types.length !== models.length) {
      throw new Error('Rock placement and models have different type counts');
    }

    this.moss = new RockMoss(paintDark, paintLight);
    this.params = Rocks.defaultParams();
    this.types = models.map((model, i) =>
      Rocks.createType(model, texture, placement, i),
    );
    this.scatter = new Scatter(this.types, ROCKS.scatter);
    this.colliders = new RockColliders(physics, heightField, this.types);
    this.group = new THREE.Group();

    this.setMeshes();
    this.setMoss();
  }

  public get totalCount(): number {
    return this.scatter.totalCount;
  }

  public get activeCount(): number {
    return this.scatter.activeCount;
  }

  public get colliderCount(): number {
    return this.colliders.count;
  }

  public showFar(isShowingFar: boolean): void {
    this.scatter.setActiveRadius(
      isShowingFar ? ROCKS.farRadius : this.params.activeRadius,
    );
  }

  public applyParams(): void {
    this.scatter.setActiveRadius(this.params.activeRadius);
    this.moss.setParams(this.params.moss);
  }

  public resetParams(): void {
    const defaults = Rocks.defaultParams();
    this.params.activeRadius = defaults.activeRadius;
    Object.assign(this.params.moss, defaults.moss);
    this.applyParams();
  }

  public showColliders(show: boolean): void {
    this.colliders.showView(show);
  }

  public prepareRender(view: InstanceView): void {
    this.scatter.prepareRender(view);
  }

  public update(position: THREE.Vector3): void {
    this.scatter.update(position.x, position.z);
    this.colliders.update(position.x, position.z);
  }

  public destroy(): void {
    this.colliders.destroy();
    this.scatter.destroy();
    for (const type of this.types) {
      type.geometry.dispose();
      type.material.dispose();
    }
    this.group.removeFromParent();
  }

  private setMeshes(): void {
    for (const mesh of this.scatter.meshes) {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.group.add(mesh);
    }
    this.group.add(this.colliders.group);
  }

  private setMoss(): void {
    for (const type of this.types) this.moss.apply(type.material);
  }

  private static defaultParams(): RocksParams {
    const { scatter, moss } = ROCKS;
    return {
      activeRadius: scatter.activeRadius,
      moss: {
        amount: moss.amount,
        sharpness: moss.sharpness,
        noiseScale: moss.noiseScale,
        detailScale: moss.detailScale,
      },
    };
  }

  private static createType(
    model: GLTF,
    texture: THREE.Texture,
    placement: PlacementSet,
    typeIndex: number,
  ): ScatterType {
    const mesh = Rocks.findMesh(model);
    const geometry = mesh.geometry.clone();
    geometry.applyMatrix4(mesh.matrixWorld);
    geometry.center();
    if (!geometry.hasAttribute('normal')) geometry.computeVertexNormals();

    const source = mesh.material as THREE.MeshStandardMaterial;
    const material = new THREE.MeshLambertMaterial({
      map: texture,
      color: source.color,
      side: THREE.FrontSide,
    });

    const size = new THREE.Vector3();
    geometry.boundingBox?.getSize(size);
    const rows = placement.types[typeIndex] ?? new Float32Array();
    const { fieldCount } = placement;
    return {
      geometry,
      material,
      matrices: placementMatrices(rows, fieldCount, size.y / 2),
      positions: placementPositions(rows, fieldCount),
    };
  }

  private static findMesh(model: GLTF): THREE.Mesh {
    const meshes: THREE.Mesh[] = [];
    model.scene.updateWorldMatrix(true, true);
    model.scene.traverse((child) => {
      if (child instanceof THREE.Mesh) meshes.push(child as THREE.Mesh);
    });
    const mesh = meshes.at(-1);
    if (!mesh || !(mesh.material instanceof THREE.MeshStandardMaterial)) {
      throw new Error('Rock model has no textured mesh');
    }
    return mesh;
  }
}
