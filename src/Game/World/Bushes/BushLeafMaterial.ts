import * as THREE from 'three';
import { BUSHES } from '../../../Config/bushes';
import { TERRAIN } from '../../../Config/terrain';
import leafFragment from '../../../Shaders/Bushes/leaf.frag';
import leafVertex from '../../../Shaders/Bushes/leaf.vert';
import bushLeaf from '../../../Shaders/Chunks/bushLeaf.glsl';
import shadowFragment from '../../../Shaders/Patches/BushLeafShadow/fragment.glsl';
import shadowFragmentPars from '../../../Shaders/Patches/BushLeafShadow/fragmentPars.glsl';
import shadowVertex from '../../../Shaders/Patches/BushLeafShadow/vertex.glsl';
import shadowVertexPars from '../../../Shaders/Patches/BushLeafShadow/vertexPars.glsl';
import type {
  BushesParams,
  BushLeafMaterialSetup,
  BushLeafUniforms,
} from '../../../Types/bushes';
import type {
  CrownLeafMaterials,
  CrownLeafUniforms,
} from '../../../Types/treeCrowns';
import type { WindState } from '../../../Types/wind';
import { frameShare } from '../../Utils/smoothing';

export default class BushLeafMaterial {
  private readonly params: BushesParams;
  private readonly uniforms: BushLeafUniforms;
  private readonly leavesPerRow: number;
  private readonly lastFocus: THREE.Vector2;
  private hasFocus: boolean;

  public readonly material: THREE.ShaderMaterial;
  public readonly depthMaterial: THREE.MeshDepthMaterial;

  public constructor(setup: BushLeafMaterialSetup) {
    this.params = setup.params;
    this.uniforms = BushLeafMaterial.createUniforms(setup);
    this.leavesPerRow = setup.leavesPerRow;
    this.lastFocus = new THREE.Vector2();
    this.hasFocus = false;
    this.material = this.createMaterial({}, this.uniforms);
    this.depthMaterial = this.createDepthMaterial(
      {},
      this.uniforms,
      'bushLeafShadow',
    );
    this.applyParams();
  }

  public get growTime(): number {
    return this.uniforms.uGrowTime.value;
  }

  public applyParams(): void {
    const { colors } = this.params;
    const uniforms = this.uniforms;
    uniforms.uShadowColor.value.copy(colors.shadow);
    uniforms.uMidColor.value.copy(colors.mid);
    uniforms.uHighlightColor.value.copy(colors.highlight);
    uniforms.uColorVariation.value = this.params.colorVariation;
    uniforms.uVariationTiling.value = this.params.variationTiling;
    uniforms.uBreezeScale.value = this.params.breezeScale;
    uniforms.uSquallScale.value = this.params.squallScale;
    uniforms.uPlayerRadius.value = this.params.pushRadius;
    uniforms.uPlayerBendStrength.value = this.params.pushStrength;
  }

  public createCrownMaterials(
    crownUniforms: CrownLeafUniforms,
    paletteCount: number,
  ): CrownLeafMaterials {
    const defines = { CROWN_LEAVES: '', CROWN_PALETTES: paletteCount };
    const uniforms = { ...this.uniforms, ...crownUniforms };
    return {
      material: this.createMaterial(defines, uniforms),
      depthMaterial: this.createDepthMaterial(
        defines,
        uniforms,
        'crownLeafShadow',
      ),
    };
  }

  public update(focus: THREE.Vector3, delta: number, wind: WindState): void {
    const uniforms = this.uniforms;
    uniforms.uGrowTime.value += delta;
    uniforms.uWindDirection.value.copy(wind.direction);
    uniforms.uWindSpeed.value = wind.speed;
    uniforms.uWindPhase.value = wind.phase;
    uniforms.uWindGust.value = wind.gust;
    this.uniforms.uPlayerPosition.value.copy(focus);
    this.updatePlayerVelocity(focus, delta);
  }

  public destroy(): void {
    this.material.dispose();
    this.depthMaterial.dispose();
  }

  private updatePlayerVelocity(focus: THREE.Vector3, delta: number): void {
    if (this.hasFocus && delta > 0) {
      const velocity = this.uniforms.uPlayerVelocity.value;
      const smoothing = frameShare(this.params.velocitySmoothing, delta);
      const rawX = (focus.x - this.lastFocus.x) / delta;
      const rawZ = (focus.z - this.lastFocus.y) / delta;
      velocity.x += (rawX - velocity.x) * smoothing;
      velocity.y += (rawZ - velocity.y) * smoothing;
    }
    this.lastFocus.set(focus.x, focus.z);
    this.hasFocus = true;
  }

  private createMaterial(
    defines: Record<string, string | number>,
    uniforms: Record<string, THREE.IUniform>,
  ): THREE.ShaderMaterial {
    return new THREE.ShaderMaterial({
      vertexShader: `${bushLeaf}\n${leafVertex}`,
      fragmentShader: leafFragment,
      defines: {
        LEAVES_PER_ROW: this.leavesPerRow,
        FOG_PER_VERTEX: '',
        ...defines,
      },
      uniforms: {
        ...THREE.UniformsUtils.merge([
          THREE.UniformsLib.lights,
          THREE.UniformsLib.fog,
        ]),
        ...uniforms,
      },
      side: THREE.DoubleSide,
      lights: true,
      fog: true,
    });
  }

  private createDepthMaterial(
    defines: Record<string, string | number>,
    uniforms: Record<string, THREE.IUniform>,
    cacheKey: string,
  ): THREE.MeshDepthMaterial {
    const material = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide });
    material.defines = { LEAVES_PER_ROW: this.leavesPerRow, ...defines };
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms);
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>\n${bushLeaf}\n${shadowVertexPars}`,
        )
        .replace('#include <project_vertex>', shadowVertex);
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>\n${shadowFragmentPars}`,
        )
        .replace(
          '#include <alphatest_fragment>',
          `#include <alphatest_fragment>\n${shadowFragment}`,
        );
    };
    material.customProgramCacheKey = () => cacheKey;
    return material;
  }

  private static createUniforms({
    leafTexture,
    leafMask,
    variationMask,
    lightDirection,
    burn,
  }: BushLeafMaterialSetup): BushLeafUniforms {
    const { middle, sky, sun, card, variety } = BUSHES.light;
    return {
      ...burn,
      uLeaves: { value: leafTexture },
      uGrowTime: { value: 0 },
      uLeafMask: { value: leafMask },
      uVariationMask: { value: variationMask },
      uTerrainSize: { value: TERRAIN.width },
      uVariationTiling: { value: 0 },
      uColorVariation: { value: 0 },
      uLeafLight: { value: new THREE.Vector4(middle, sky, sun, card) },
      uLeafVariety: { value: variety },
      uLightDirection: { value: lightDirection },
      uShadowColor: { value: new THREE.Color() },
      uMidColor: { value: new THREE.Color() },
      uHighlightColor: { value: new THREE.Color() },
      uWindDirection: { value: new THREE.Vector2(0, 1) },
      uWindSpeed: { value: 0 },
      uWindPhase: { value: 0 },
      uWindGust: { value: 0 },
      uBreezeScale: { value: 0 },
      uSquallScale: { value: 0 },
      uPlayerPosition: { value: new THREE.Vector3() },
      uPlayerVelocity: { value: new THREE.Vector2() },
      uPlayerRadius: { value: 0 },
      uPlayerBendStrength: { value: 0 },
    };
  }
}
