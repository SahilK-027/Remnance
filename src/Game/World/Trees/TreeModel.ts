import * as THREE from 'three';
import { TREES } from '../../../Config/trees';
import leafCardNormal from '../../../Shaders/Patches/LeafCard/normal.glsl';
import growFragment from '../../../Shaders/Patches/TreeGrow/fragment.glsl';
import growFragmentPars from '../../../Shaders/Patches/TreeGrow/fragmentPars.glsl';
import growVertex from '../../../Shaders/Patches/TreeGrow/vertex.glsl';
import growVertexPars from '../../../Shaders/Patches/TreeGrow/vertexPars.glsl';
import seasonFragmentPars from '../../../Shaders/Patches/TreeSeason/fragmentPars.glsl';
import seasonMap from '../../../Shaders/Patches/TreeSeason/map.glsl';
import windVertex from '../../../Shaders/Patches/TreeWind/vertex.glsl';
import windVertexPars from '../../../Shaders/Patches/TreeWind/vertexPars.glsl';
import type { Season } from '../../../Types/seasons';
import type { TreeModelSetup, TreeShaderSetup } from '../../../Types/trees';
import { collectMeshes, mergeCentered } from '../Placement/modelGeometry';

export default class TreeModel {
  private static readonly WHOLE_TREE_LEAVES_FROM = 0.62; // height share above which a tree with one material has leaves
  private static readonly LEAF_EMITTER_NAME = /^Leaves/i;

  private readonly textures: Readonly<Record<Season, THREE.Texture>> | null;
  private readonly seasonUniforms: {
    readonly uSeasonFrom: THREE.IUniform<THREE.Texture | null>;
    readonly uSeasonTo: THREE.IUniform<THREE.Texture | null>;
  };

  public readonly geometry: THREE.BufferGeometry;
  public readonly materials: THREE.MeshLambertMaterial[];
  public readonly halfHeight: number;
  public readonly radius: number;
  public readonly shift: THREE.Vector3; // added to the source model to centre it

  public constructor(
    { model, textures, leafEmitter }: TreeModelSetup,
    shader: TreeShaderSetup,
  ) {
    this.textures = textures;
    this.seasonUniforms = {
      uSeasonFrom: { value: textures?.spring ?? null },
      uSeasonTo: { value: textures?.spring ?? null },
    };
    const meshes = collectMeshes(
      model,
      leafEmitter ? TreeModel.LEAF_EMITTER_NAME : undefined,
    );
    const { sources, indices } = TreeModel.groupMaterials(meshes);
    this.shift = new THREE.Vector3();
    this.geometry = mergeCentered(meshes, indices, this.shift);

    const size = new THREE.Vector3();
    this.geometry.boundingBox?.getSize(size);
    this.halfHeight = size.y / 2;
    this.radius = Math.max(size.x, size.z) / 2;

    this.materials = sources.map((source) =>
      this.createMaterial(source, sources.length === 1, shader),
    );
  }

  public applySeason(from: Season, to: Season, progress: number): void {
    const { textures } = this;
    if (!textures) return;
    this.seasonUniforms.uSeasonFrom.value = textures[from];
    this.seasonUniforms.uSeasonTo.value = textures[to];
    const dominant = progress < 0.5 ? textures[from] : textures[to];
    for (const material of this.materials) material.map = dominant;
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

  private createMaterial(
    source: THREE.MeshStandardMaterial,
    isWholeTree: boolean,
    shader: TreeShaderSetup,
  ): THREE.MeshLambertMaterial {
    const material = new THREE.MeshLambertMaterial({
      map: this.textures?.spring ?? source.map,
      color: source.color,
      side: THREE.FrontSide,
    });
    const leafCard = source.transparent || source.alphaTest > 0;
    if (leafCard) {
      material.alphaTest =
        source.alphaTest > 0 ? source.alphaTest : TREES.leafAlphaTest;
      material.side = THREE.DoubleSide;
      material.defines = { FOG_PER_VERTEX: '', TREE_LEAVES: '' };
    }
    this.patch(material, leafCard, isWholeTree, shader);
    return material;
  }

  private patch(
    material: THREE.Material,
    leafCard: boolean,
    isWholeTree: boolean,
    { uniforms, windStrengthMult }: TreeShaderSetup,
  ): void {
    const wind = windStrengthMult !== null;
    const seasonal = this.textures !== null;
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms, this.seasonUniforms, {
        uTreeHalfHeight: { value: this.halfHeight },
        uWindStrengthMult: { value: windStrengthMult ?? 0 },
        uLeavesFrom: {
          value: isWholeTree ? TreeModel.WHOLE_TREE_LEAVES_FROM : 0,
        },
      });
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>\n${growVertexPars}\n${wind ? windVertexPars : ''}`,
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>\n${growVertex}\n${wind ? windVertex : ''}`,
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>\n${growFragmentPars}\n${seasonal ? seasonFragmentPars : ''}`,
        )
        .replace(
          '#include <alphatest_fragment>',
          `#include <alphatest_fragment>\n${growFragment}`,
        );
      if (seasonal) {
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <map_fragment>',
          seasonMap,
        );
      }
      if (leafCard) {
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <normal_fragment_begin>',
          `#include <normal_fragment_begin>\n${leafCardNormal}`,
        );
      }
    };
    material.customProgramCacheKey = () =>
      `tree_${String(leafCard)}_${String(wind)}_${String(seasonal)}`;
  }
}
