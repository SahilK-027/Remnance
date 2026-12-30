import * as THREE from 'three';
import { GRASS } from '../../../Config/grass';
import { TERRAIN } from '../../../Config/terrain';
import { WATER } from '../../../Config/water';
import bladePassFragment from '../../../Shaders/Grass/bladePass.frag';
import bladePassVertex from '../../../Shaders/Grass/bladePass.vert';
import field from '../../../Shaders/Grass/field.glsl';
import lodZero from '../../../Shaders/Grass/lodZero.glsl';
import begin from '../../../Shaders/Patches/Grass/begin.glsl';
import beginNormal from '../../../Shaders/Patches/Grass/beginNormal.glsl';
import color from '../../../Shaders/Patches/Grass/color.glsl';
import fragmentPars from '../../../Shaders/Patches/Grass/fragmentPars.glsl';
import vertexPars from '../../../Shaders/Patches/Grass/vertexPars.glsl';
import type {
  GrassParams,
  GrassSetup,
  GrassUniforms,
} from '../../../Types/grass';

export default class GrassMaterial {
  private static readonly SHRINE_SLOTS = 3;
  private static readonly SPRING_SLOTS = 4;

  private readonly params: GrassParams;
  private readonly forestCover: THREE.Texture;
  private readonly noForest: THREE.DataTexture; // black, stands in for forest cover while it is off
  private readonly distribution: THREE.DataTexture;
  private readonly heights: THREE.DataTexture;

  public readonly uniforms: GrassUniforms;
  public readonly material: THREE.MeshLambertMaterial;
  public readonly bladePassMaterial: THREE.ShaderMaterial; // kept across rebuilds, so a new reach compiles nothing

  public constructor(setup: GrassSetup, params: GrassParams) {
    this.params = params;
    this.forestCover = setup.forestCover;
    this.noForest = GrassMaterial.createBlack();
    this.distribution = GrassMaterial.createDistribution(setup.distribution);
    this.heights = GrassMaterial.createHeights(setup.heights, setup.heightSize);
    this.uniforms = this.createUniforms(setup);
    this.material = this.createMaterial();
    this.bladePassMaterial = this.createBladePassMaterial();
    this.applyParams();
  }

  public get shrines(): THREE.Vector4[] {
    return this.uniforms.uShrines?.value as THREE.Vector4[];
  }

  public get springs(): THREE.Vector4[] {
    return this.uniforms.uSprings?.value as THREE.Vector4[];
  }

  public applyParams(): void {
    const params = this.params;
    const set = (name: string, value: unknown): void => {
      const uniform = this.uniforms[name];
      if (uniform) uniform.value = value;
    };
    const copy = (name: string, value: THREE.Color): void => {
      (this.uniforms[name]?.value as THREE.Color).copy(value);
    };
    copy('uGrassColorDark', params.colors.dark);
    copy('uGrassColorLight', params.colors.light);
    copy('uPaintColor1', params.colors.paintDark);
    copy('uPaintColor2', params.colors.paintLight);
    set('uGrassDistance', params.tileSize);
    set('uGrassFadeRadius', params.fadeRadius);
    set('uGrassHeight', params.height);
    set('uGrassNoiseThreshold', params.presenceThreshold);
    set('uGrassNoiseSoftness', params.presenceSoftness);
    set('uSeasonHeight', params.seasonHeight);
    set('uSeasonDry', params.seasonDry);
    set('uSeasonTint', params.seasonTint);
    set('uSeasonDensity', params.seasonDensity);
    set('uTipBleach', params.tipBleach);
    set('uDriftRusset', params.driftRusset);
    set('uSnowGrass', params.seasonSnow);
    set('uMeadowLean', params.lean);
    set('uWindWaveStrength', params.windWaveStrength);
    set('uWindBaseStrength', params.windBaseStrength);
    set('uPlayerRadius', params.pushRadius);
    set('uPlayerBendStrength', params.pushStrength);
    set(
      'uForestCover',
      params.useForestCover ? this.forestCover : this.noForest,
    );
  }

  public destroy(): void {
    this.material.dispose();
    this.bladePassMaterial.dispose();
    this.noForest.dispose();
    this.distribution.dispose();
    this.heights.dispose();
  }

  private createMaterial(): THREE.MeshLambertMaterial {
    const material = new THREE.MeshLambertMaterial({ side: THREE.FrontSide });
    material.defines = { FOG_PER_VERTEX: '' };
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, this.uniforms);
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>\n${vertexPars}\n${field}`,
        )
        .replace('#include <beginnormal_vertex>', beginNormal)
        .replace('#include <begin_vertex>', begin);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\n${fragmentPars}`)
        .replace('#include <color_fragment>', color);
    };
    material.customProgramCacheKey = () => 'grass';
    return material;
  }

  private createBladePassMaterial(): THREE.ShaderMaterial {
    return new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      uniforms: {
        ...this.uniforms,
        uBladeInA: { value: null },
        uBladeInB: { value: null },
      },
      vertexShader: bladePassVertex,
      fragmentShader: `${lodZero}\n${field}\n${bladePassFragment}`,
      defines: { USE_SNOW: '' },
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    });
  }

  private createUniforms(setup: GrassSetup): GrassUniforms {
    const { meadow, ground, wind, push, clearings } = GRASS;
    const slots = (count: number): THREE.Vector4[] =>
      Array.from({ length: count }, () => new THREE.Vector4());
    for (const texture of [setup.noiseHeight, setup.noiseNormal]) {
      texture.wrapS = THREE.RepeatWrapping;
      texture.wrapT = THREE.RepeatWrapping;
    }
    return {
      ...setup.burn,
      ...setup.floors.uniforms,
      uPlayerPosition: { value: new THREE.Vector3() },
      uGrassCenter: { value: new THREE.Vector2() },
      uGrassDistance: { value: 0 },
      uGrassFadeRadius: { value: 0 },
      uGrassColorDark: { value: new THREE.Color() },
      uGrassColorLight: { value: new THREE.Color() },
      uPaintColor1: { value: new THREE.Color() },
      uPaintColor2: { value: new THREE.Color() },
      uMeadowTint: { value: meadow.tint },
      uSeasonDry: { value: 0 },
      uSnowGrass: { value: 0 },
      uSnowMask: { value: new THREE.Vector2() },
      uPerlinNoise: { value: setup.snowNoise },
      uSeasonTint: { value: 0 },
      uDriftRusset: { value: 0 },
      uDriftStrength: { value: meadow.driftStrength },
      uTerrainSize: { value: TERRAIN.width },
      uTerrainNormalMap: { value: setup.noiseNormal },
      uNormalStrength: { value: ground.normalStrength },
      uTerrainNormalScale: { value: ground.normalScale },
      uWindDirection: { value: new THREE.Vector2(1, 0) },
      uWindPhase: { value: 0 },
      uWindScroll: { value: new THREE.Vector2() },
      uWindAmplitude: { value: wind.amplitudeMin },
      uWindWaveTiling: { value: wind.waveTiling },
      uWindWaveStrength: { value: 0 },
      uWindBaseTiling: { value: wind.baseTiling },
      uWindBaseStrength: { value: 0 },
      uPlayerVelocity: { value: new THREE.Vector2() },
      uPlayerRadius: { value: push.radius },
      uPlayerBendStrength: { value: push.strength },
      uWaterLevel: { value: WATER.level },
      uBeachLevel: { value: WATER.level },
      uBeachRingWidth: { value: TERRAIN.beachWidth },
      uBeachSandHeight: { value: TERRAIN.beachSandHeight },
      uBeachGrassCut: { value: TERRAIN.beachGrassCut },
      uDisplacementMap: { value: setup.noiseHeight },
      uRockSlopeStart: { value: TERRAIN.rockSlopeStart },
      uRockSlopeEnd: { value: TERRAIN.rockSlopeEnd },
      uRockBreakup: { value: TERRAIN.rockBreakup },
      uRockNoiseUvScale: { value: ground.rockNoiseScale },
      uIslandRadius: { value: TERRAIN.islandRadius },
      uGrassNoiseThreshold: { value: 0 },
      uGrassNoiseSoftness: { value: 0 },
      uGrassHeight: { value: 0 },
      uMeadowHeight: { value: new THREE.Vector2(...meadow.heightRange) },
      uMeadowWidth: { value: new THREE.Vector2(...meadow.widthRange) },
      uMeadowDensity: { value: new THREE.Vector2(...meadow.densityRange) },
      uMeadowLean: { value: 0 },
      uForestCover: { value: this.noForest },
      uForestShade: { value: meadow.forestShade },
      uMeadowAlt: { value: new THREE.Vector3(...meadow.altitude) },
      uMeadowSlopeShort: { value: meadow.slopeShort },
      uMeadowWet: { value: meadow.wetLush },
      uMeadowClump: { value: new THREE.Vector2(...meadow.clump) },
      uMeadowEdgeShort: { value: meadow.edgeShort },
      uMeadowOpen: { value: meadow.openBoost },
      uTuftFan: { value: GRASS.tuft.fan },
      uMeadowLow: { value: new THREE.Vector2(...meadow.low) },
      uSeasonHeight: { value: 0 },
      uSeasonDensity: { value: 0 },
      uBladeHalfW: {
        value:
          (GRASS.tileSize / GRASS.bladesPerAxis) * GRASS.blade.widthRatio * 0.5,
      },
      uMeadowTuft: { value: new THREE.Vector4(...meadow.tuft) },
      uShrines: { value: slots(GrassMaterial.SHRINE_SLOTS) },
      uSprings: { value: slots(GrassMaterial.SPRING_SLOTS) },
      uShrineMinHeight: { value: clearings.minHeight },
      uGrassDistributionMap: { value: this.distribution },
      uBakedHeightMap: { value: this.heights },
      uBakedHeightSize: { value: setup.heightSize },
      uTipBleach: { value: 0 },
      uRootBlend: { value: meadow.rootBlend },
      uRootDarken: { value: meadow.rootDarken },
      uEdgeBlend: { value: meadow.edgeBlend },
    };
  }

  private static createBlack(): THREE.DataTexture {
    const texture = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
    texture.needsUpdate = true;
    return texture;
  }

  private static createDistribution(data: Float32Array): THREE.DataTexture {
    const size = Math.round(Math.sqrt(data.length / 4));
    const bytes = new Uint8Array(data.length);
    for (let i = 0; i < data.length; i++) {
      bytes[i] = Math.round((data[i] ?? 0) * 255);
    }
    const texture = new THREE.DataTexture(bytes, size, size, THREE.RGBAFormat);
    texture.minFilter = THREE.LinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.needsUpdate = true;
    return texture;
  }

  private static createHeights(
    heights: Float32Array,
    size: number,
  ): THREE.DataTexture {
    const texture = new THREE.DataTexture(
      heights,
      size,
      size,
      THREE.RedFormat,
      THREE.FloatType,
    );
    texture.minFilter = THREE.LinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.needsUpdate = true;
    return texture;
  }
}
