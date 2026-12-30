import * as THREE from 'three';
import { TREES } from '../../../Config/trees';
import leafCardNormal from '../../../Shaders/Patches/LeafCard/normal.glsl';
import barkFragmentPars from '../../../Shaders/Patches/TreeBark/fragmentPars.glsl';
import barkLight from '../../../Shaders/Patches/TreeBark/light.glsl';
import barkMap from '../../../Shaders/Patches/TreeBark/map.glsl';
import barkNormal from '../../../Shaders/Patches/TreeBark/normal.glsl';
import bendNormal from '../../../Shaders/Patches/TreeBend/normal.glsl';
import bendVertex from '../../../Shaders/Patches/TreeBend/vertex.glsl';
import bendVertexPars from '../../../Shaders/Patches/TreeBend/vertexPars.glsl';
import growFragment from '../../../Shaders/Patches/TreeGrow/fragment.glsl';
import growFragmentPars from '../../../Shaders/Patches/TreeGrow/fragmentPars.glsl';
import growVertex from '../../../Shaders/Patches/TreeGrow/vertex.glsl';
import growVertexPars from '../../../Shaders/Patches/TreeGrow/vertexPars.glsl';
import seasonFragmentPars from '../../../Shaders/Patches/TreeSeason/fragmentPars.glsl';
import seasonMap from '../../../Shaders/Patches/TreeSeason/map.glsl';
import toneFragmentPars from '../../../Shaders/Patches/TreeTone/fragmentPars.glsl';
import toneMap from '../../../Shaders/Patches/TreeTone/map.glsl';
import toneVertex from '../../../Shaders/Patches/TreeTone/vertex.glsl';
import toneVertexPars from '../../../Shaders/Patches/TreeTone/vertexPars.glsl';
import windVertex from '../../../Shaders/Patches/TreeWind/vertex.glsl';
import windVertexPars from '../../../Shaders/Patches/TreeWind/vertexPars.glsl';
import type { Season } from '../../../Types/seasons';
import type {
  SeasonTones,
  ToneRamp,
  TreeModelSetup,
  TreeShaderSetup,
  TreeToneSetup,
  TreeToneUniforms,
} from '../../../Types/trees';
import {
  extendShader,
  LIGHTS,
  type ShaderSource,
} from '../../Utils/shaderPatch';
import { collectMeshes, mergeCentered } from '../Placement/modelGeometry';

export default class TreeModel {
  private static readonly WHOLE_TREE_LEAVES_FROM = 0.62; // height share above which a tree with one material has leaves
  private static readonly LEAF_EMITTER_NAME = /^Leaves/i;
  private static readonly TONE_SOURCE = 'uv1'; // the model carries its baked light in the second uv set

  private readonly textures: Readonly<Record<Season, THREE.Texture>> | null;
  private readonly bark: Readonly<Record<Season, THREE.Texture>> | null;
  private readonly tone: TreeToneSetup | null;
  private readonly bendShape: THREE.IUniform<THREE.Vector4>;
  private readonly toneUniforms: Readonly<
    Record<keyof SeasonTones, TreeToneUniforms>
  >;
  private readonly seasonUniforms: {
    readonly uSeasonFrom: THREE.IUniform<THREE.Texture | null>;
    readonly uSeasonTo: THREE.IUniform<THREE.Texture | null>;
    readonly uBarkFrom: THREE.IUniform<THREE.Texture | null>;
    readonly uBarkTo: THREE.IUniform<THREE.Texture | null>;
  };

  public readonly geometry: THREE.BufferGeometry;
  public readonly materials: THREE.MeshLambertMaterial[];
  public readonly halfHeight: number;
  public readonly radius: number;
  public readonly reach: number; // widest reach from the foot, a leaning crown included
  public readonly depthMaterial: THREE.MeshDepthMaterial | null; // bends the shadow, null when the tree stands straight
  public readonly shift: THREE.Vector3; // added to the source model to centre it

  public constructor(
    { model, textures, bark, tone, leafEmitter }: TreeModelSetup,
    shader: TreeShaderSetup,
  ) {
    this.textures = textures;
    this.bark = bark;
    this.tone = tone;
    this.toneUniforms = {
      leaves: TreeModel.createToneUniforms('leaves'),
      bark: TreeModel.createToneUniforms('bark'),
    };
    this.seasonUniforms = {
      uSeasonFrom: { value: textures?.spring ?? null },
      uSeasonTo: { value: textures?.spring ?? null },
      uBarkFrom: { value: bark?.spring ?? null },
      uBarkTo: { value: bark?.spring ?? null },
    };
    if (bark) {
      for (const texture of Object.values(bark))
        texture.anisotropy = TREES.barkAnisotropy;
    }
    const meshes = collectMeshes(
      model,
      leafEmitter ? TreeModel.LEAF_EMITTER_NAME : undefined,
    );
    const { sources, indices } = TreeModel.groupMaterials(meshes);
    this.shift = new THREE.Vector3();
    this.geometry = mergeCentered(
      meshes,
      indices,
      this.shift,
      tone ? [TreeModel.TONE_SOURCE] : [],
    );
    if (tone) this.setToneAttribute();

    const size = new THREE.Vector3();
    this.geometry.boundingBox?.getSize(size);
    this.halfHeight = size.y / 2;
    this.radius = Math.max(size.x, size.z) / 2;
    this.reach = this.radius + (shader.bends?.reach ?? 0);
    if (shader.bends) this.widenBounds(shader.bends.reach);
    const { crownFrom, root, footHeight } = TREES.bend;
    this.bendShape = {
      value: new THREE.Vector4(this.halfHeight, crownFrom, root, footHeight),
    };
    this.depthMaterial = shader.bends ? this.createDepthMaterial() : null;

    this.materials = sources.map((source) =>
      this.createMaterial(source, sources.length === 1, shader),
    );
    this.applySeason('spring', 'spring', 0);
  }

  public applySeason(from: Season, to: Season, progress: number): void {
    const { textures, bark, tone } = this;
    if (tone) this.applyTones(tone.seasons[from], tone.seasons[to]);
    if (bark) {
      this.seasonUniforms.uBarkFrom.value = bark[from];
      this.seasonUniforms.uBarkTo.value = bark[to];
    }
    if (!textures) return;
    this.seasonUniforms.uSeasonFrom.value = textures[from];
    this.seasonUniforms.uSeasonTo.value = textures[to];
    const dominant = progress < 0.5 ? textures[from] : textures[to];
    for (const material of this.materials) material.map = dominant;
  }

  public destroy(): void {
    this.geometry.dispose();
    for (const material of this.materials) material.dispose();
    this.depthMaterial?.dispose();
  }

  private static createToneUniforms(part: keyof SeasonTones): TreeToneUniforms {
    const { middle, strength } = TREES.toneDetail[part];
    return {
      uToneFrom: {
        value: [new THREE.Color(), new THREE.Color(), new THREE.Color()],
      },
      uToneTo: {
        value: [new THREE.Color(), new THREE.Color(), new THREE.Color()],
      },
      uToneFromStops: { value: new THREE.Vector3() },
      uToneToStops: { value: new THREE.Vector3() },
      uToneDetail: { value: new THREE.Vector2(middle, strength) },
    };
  }

  private static setRamp(
    ramp: ToneRamp,
    colors: readonly THREE.Color[],
    stops: THREE.Vector3,
  ): void {
    colors.forEach((color, i) => color.setHex(ramp.colors[i] ?? 0));
    stops.fromArray(ramp.stops);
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

  private static patchBark(shader: ShaderSource): void {
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <lights_pars_begin>',
        `#include <lights_pars_begin>\n${barkFragmentPars}`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>\n${barkNormal}`,
      )
      .replace(LIGHTS, barkLight);
  }

  private static materialKey(source: THREE.MeshStandardMaterial): string {
    const texture = source.map?.uuid ?? 'none';
    const transparent = source.transparent ? 1 : 0;
    return `${texture}_${String(source.alphaTest)}_${String(transparent)}_${String(source.side)}`;
  }

  private widenBounds(reach: number): void {
    this.geometry.computeBoundingSphere();
    if (this.geometry.boundingSphere)
      this.geometry.boundingSphere.radius += reach;
  }

  private createDepthMaterial(): THREE.MeshDepthMaterial {
    const material = new THREE.MeshDepthMaterial();
    extendShader(material, 'treeBend', (shader) => {
      shader.uniforms.uBendShape = this.bendShape;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>\n${bendVertexPars}`)
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>\n${bendVertex}`,
        );
    });
    return material;
  }

  private setToneAttribute(): void {
    this.geometry.setAttribute(
      'aTone',
      this.geometry.getAttribute(TreeModel.TONE_SOURCE),
    );
    this.geometry.deleteAttribute(TreeModel.TONE_SOURCE);
  }

  private applyTones(from: SeasonTones, to: SeasonTones): void {
    for (const part of ['leaves', 'bark'] as const) {
      const uniforms = this.toneUniforms[part];
      TreeModel.setRamp(
        from[part],
        uniforms.uToneFrom.value,
        uniforms.uToneFromStops.value,
      );
      TreeModel.setRamp(
        to[part],
        uniforms.uToneTo.value,
        uniforms.uToneToStops.value,
      );
    }
  }

  private createMaterial(
    source: THREE.MeshStandardMaterial,
    isWholeTree: boolean,
    shader: TreeShaderSetup,
  ): THREE.MeshLambertMaterial {
    const material = new THREE.MeshLambertMaterial({
      map: this.tone?.texture ?? this.textures?.spring ?? source.map,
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
    { uniforms, windStrengthMult, bends }: TreeShaderSetup,
  ): void {
    const wind = windStrengthMult !== null;
    const seasonal = this.textures !== null;
    const barked = this.bark !== null;
    const toned = this.tone !== null;
    const bent = bends !== null;
    const toneUniforms = this.toneUniforms[leafCard ? 'leaves' : 'bark'];
    material.onBeforeCompile = (shader) => {
      Object.assign(
        shader.uniforms,
        uniforms,
        this.seasonUniforms,
        toneUniforms,
        {
          uBendShape: this.bendShape,
          uTreeHalfHeight: { value: this.halfHeight },
          uWindStrengthMult: { value: windStrengthMult ?? 0 },
          uLeavesFrom: {
            value: isWholeTree ? TreeModel.WHOLE_TREE_LEAVES_FROM : 0,
          },
        },
      );
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>\n${growVertexPars}\n${wind ? windVertexPars : ''}\n${bent ? bendVertexPars : ''}\n${toned ? toneVertexPars : ''}`,
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>\n${growVertex}\n${wind ? windVertex : ''}\n${bent ? bendVertex : ''}\n${toned ? toneVertex : ''}`,
        );
      if (bent) {
        shader.vertexShader = shader.vertexShader.replace(
          '#include <beginnormal_vertex>',
          `#include <beginnormal_vertex>\n${bendNormal}`,
        );
      }
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>\n${growFragmentPars}\n${seasonal ? seasonFragmentPars : ''}\n${toned ? toneFragmentPars : ''}`,
        )
        .replace(
          '#include <alphatest_fragment>',
          `#include <alphatest_fragment>\n${growFragment}`,
        );
      if (seasonal || toned) {
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <map_fragment>',
          toned ? toneMap : barked ? barkMap : seasonMap,
        );
      }
      if (leafCard) {
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <normal_fragment_begin>',
          `#include <normal_fragment_begin>\n${leafCardNormal}`,
        );
      }
      if (barked) TreeModel.patchBark(shader);
    };
    material.customProgramCacheKey = () =>
      `tree_${String(leafCard)}_${String(wind)}_${String(seasonal)}_${String(barked)}_${String(toned)}_${String(bent)}`;
  }
}
