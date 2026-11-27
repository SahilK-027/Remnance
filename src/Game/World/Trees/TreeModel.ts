import * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { TREES } from '../../../Config/trees';
import leafCardNormal from '../../../Shaders/Patches/LeafCard/normal.glsl';
import type { TreeModelSetup } from '../../../Types/trees';

export default class TreeModel {
  private static readonly LEAF_EMITTER_NAME = /^Leaves/i;
  private static readonly KEPT_ATTRIBUTES = ['position', 'normal', 'uv'];
  private static readonly LEAF_CARD_CACHE_KEY = 'leaf-card';

  public readonly geometry: THREE.BufferGeometry;
  public readonly materials: THREE.MeshLambertMaterial[];
  public readonly halfHeight: number; // m at scale 1
  public readonly radius: number; // m at scale 1, widest horizontal half size

  public constructor({ model, texture, leafEmitter }: TreeModelSetup) {
    const meshes = TreeModel.findMeshes(model, leafEmitter);
    const { sources, indices } = TreeModel.groupMaterials(meshes);

    this.materials = sources.map((source) =>
      TreeModel.createMaterial(source, texture),
    );
    this.geometry = TreeModel.merge(meshes, indices);

    const size = new THREE.Vector3();
    this.geometry.boundingBox?.getSize(size);
    this.halfHeight = size.y / 2;
    this.radius = Math.max(size.x, size.z) / 2;
  }

  public destroy(): void {
    this.geometry.dispose();
    for (const material of this.materials) material.dispose();
  }

  private static groupMaterials(meshes: readonly THREE.Mesh[]): {
    sources: THREE.MeshStandardMaterial[];
    indices: number[];
  } {
    const byKey = new Map<string, number>();
    const sources: THREE.MeshStandardMaterial[] = [];
    const indices = meshes.map((mesh) => {
      const source = mesh.material as THREE.MeshStandardMaterial;
      const key = TreeModel.materialKey(source);
      let index = byKey.get(key);
      if (index === undefined) {
        index = sources.push(source) - 1;
        byKey.set(key, index);
      }
      return index;
    });
    return { sources, indices };
  }

  private static materialKey(source: THREE.MeshStandardMaterial): string {
    const texture = source.map?.uuid ?? 'none';
    const transparent = source.transparent ? 1 : 0;
    return `${texture}_${String(source.alphaTest)}_${String(transparent)}_${String(source.side)}`;
  }

  private static createMaterial(
    source: THREE.MeshStandardMaterial,
    texture: THREE.Texture | null,
  ): THREE.MeshLambertMaterial {
    const material = new THREE.MeshLambertMaterial({
      map: texture ?? source.map,
      color: source.color,
      side: THREE.FrontSide,
    });
    if (source.transparent || source.alphaTest > 0) {
      material.alphaTest =
        source.alphaTest > 0 ? source.alphaTest : TREES.leafAlphaTest;
      material.side = THREE.DoubleSide;
      TreeModel.applyLeafCard(material);
    }
    return material;
  }

  private static applyLeafCard(material: THREE.Material): void {
    material.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <normal_fragment_begin>',
        `#include <normal_fragment_begin>\n${leafCardNormal}`,
      );
    };
    material.customProgramCacheKey = () => TreeModel.LEAF_CARD_CACHE_KEY;
  }

  private static preparePart(mesh: THREE.Mesh): THREE.BufferGeometry {
    const part = mesh.geometry.clone();
    part.applyMatrix4(mesh.matrixWorld);
    for (const name of Object.keys(part.attributes)) {
      if (!TreeModel.KEPT_ATTRIBUTES.includes(name)) part.deleteAttribute(name);
    }
    if (!part.index) {
      const count = part.getAttribute('position').count;
      part.setIndex([...Array(count).keys()]);
    }
    if (!part.hasAttribute('normal')) part.computeVertexNormals();
    return part;
  }

  private static findMeshes(model: GLTF, leafEmitter: boolean): THREE.Mesh[] {
    const meshes: THREE.Mesh[] = [];
    model.scene.updateWorldMatrix(true, true);
    model.scene.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      if (leafEmitter && TreeModel.LEAF_EMITTER_NAME.test(child.name)) return;
      meshes.push(child as THREE.Mesh);
    });
    return meshes;
  }

  private static merge(
    meshes: readonly THREE.Mesh[],
    partMaterials: readonly number[],
  ): THREE.BufferGeometry {
    const parts = meshes.map((mesh) => TreeModel.preparePart(mesh));
    if (!parts.every((part) => part.hasAttribute('uv'))) {
      for (const part of parts) part.deleteAttribute('uv');
    }
    const merged = mergeGeometries(parts, true);
    for (const part of parts) part.dispose();

    merged.groups.forEach((group, i) => {
      group.materialIndex = partMaterials[i] ?? 0;
    });
    merged.computeBoundingBox();
    const center = new THREE.Vector3();
    merged.boundingBox?.getCenter(center);
    merged.translate(0, -center.y, 0);
    merged.computeBoundingBox();
    return merged;
  }
}
