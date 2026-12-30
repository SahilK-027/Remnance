import * as THREE from 'three';
import { MOSS } from '../../../Config/moss';
import { TERRAIN } from '../../../Config/terrain';
import color from '../../../Shaders/Patches/Terrain/color.glsl';
import fragmentPars from '../../../Shaders/Patches/Terrain/fragmentPars.glsl';
import normal from '../../../Shaders/Patches/Terrain/normal.glsl';
import vertex from '../../../Shaders/Patches/Terrain/vertex.glsl';
import vertexPars from '../../../Shaders/Patches/Terrain/vertexPars.glsl';
import type { SeasonTerrainConfig } from '../../../Types/seasons';
import type { TerrainMaterialSetup } from '../../../Types/terrain';

export default class TerrainMaterial {
  private static readonly CACHE_KEY = 'terrain';
  private static readonly MESH_CACHE_KEY = 'terrainMesh';
  private static readonly SHARED_WITH_GRASS = [
    'uPaintColor1',
    'uPaintColor2',
    'uMeadowTint',
    'uSeasonTint',
    'uDriftRusset',
    'uDriftStrength',
    'uGrassNoiseThreshold',
    'uGrassNoiseSoftness',
    'uDisplacementMap',
    'uGrassDistributionMap',
    'uBakedHeightMap',
    'uTerrainSize',
    'uRockSlopeStart',
    'uRockSlopeEnd',
    'uRockBreakup',
    'uRockNoiseUvScale',
    'uIslandRadius',
    'uBeachRingWidth',
    'uBeachSandHeight',
    'uBeachGrassCut',
    'uWaterLevel',
    'uBurnMap',
    'uBurn',
  ] as const;

  private readonly shoreMap: THREE.DataTexture;

  public readonly uniforms: Record<string, THREE.IUniform>;
  public readonly material: THREE.MeshLambertMaterial;
  public readonly meshMaterial: THREE.MeshLambertMaterial; // the same ground paint on free-standing meshes, sloped by their own normals

  public constructor(setup: TerrainMaterialSetup) {
    this.shoreMap = TerrainMaterial.createShoreMap(setup);
    for (const texture of [
      setup.cliffAlbedo,
      setup.cliffNormal,
      setup.cliffAo,
    ]) {
      texture.anisotropy = 4;
    }
    for (const texture of [setup.sandAlbedo, setup.sandNormal, setup.sandAo]) {
      texture.anisotropy = 8;
    }
    this.uniforms = this.createUniforms(setup);
    this.applyDefaults();
    this.material = this.createMaterial(false);
    this.meshMaterial = this.createMaterial(true);
  }

  public setRain(intensity: number): void {
    this.set('uRainIntensity', intensity);
  }

  public applySeason(terrain: SeasonTerrainConfig): void {
    this.color('uDirtColor1', terrain.dirtDampColor);
    this.color('uDirtColor2', terrain.dirtDryColor);
    this.set('uDirtStrength', terrain.dirtStrength);
    this.color('uUnderwaterShallow', terrain.underwaterShallowColor);
    this.color('uUnderwaterDeep', terrain.underwaterDeepColor);
  }

  public applyDefaults(): void {
    const { material } = TERRAIN;
    const { dirt, cliff, sand, bed, wetness } = material;
    this.color('uDirtColor1', material.dirtColorDamp);
    this.color('uDirtColor2', material.dirtColorDry);
    this.set('uDirtStrength', material.dirtStrength);
    this.color('uStoneColor', dirt.stoneColor);
    (this.uniforms.uDirtParams?.value as THREE.Vector4).set(
      dirt.stoneCell,
      dirt.stoneDensity,
      dirt.damp,
      dirt.rim,
    );
    (this.uniforms.uDirtScales?.value as THREE.Vector4).set(
      dirt.blotchScale,
      dirt.midScale,
      dirt.grainScale,
      dirt.grain,
    );
    (this.uniforms.uStoneCluster?.value as THREE.Vector2).set(
      dirt.stoneClusterScale,
      dirt.stoneClusterThreshold,
    );
    this.color('uRockColor1', material.rockColorDark);
    this.color('uRockColor2', material.rockColorLight);
    this.set('uShoreRockCut', material.shoreRockCut);
    this.set('uCliffTiling', cliff.tiling);
    this.set('uCliffColorStrength', cliff.colorStrength);
    this.set('uCliffNormalStrength', cliff.normalStrength);
    this.set('uCliffAoStrength', cliff.aoStrength);
    this.color('uSandColor1', material.sandColorDark);
    this.color('uSandColor2', material.sandColorLight);
    this.set('uSandTiling', sand.tiling);
    this.set('uSandColorStrength', sand.colorStrength);
    this.set('uSandNormalStrength', sand.normalStrength);
    this.set('uSandAoStrength', sand.aoStrength);
    this.set('uSandDepthFade', sand.depthFade);
    this.color('uUnderwaterShallow', material.underwaterShallow);
    this.color('uUnderwaterDeep', material.underwaterDeep);
    this.set('uUnderwaterDepthRange', material.underwaterDepthRange);
    this.set('uWaterlineBlend', material.waterlineBlend);
    (this.uniforms.uBedStone?.value as THREE.Vector4).set(
      bed.stoneStrength,
      bed.stoneCell,
      bed.stoneFadeStart,
      bed.stoneFadeEnd,
    );
    this.set('uBedStoneDensity', bed.stoneDensity);
    this.set('uBedRefract', bed.refraction);
    this.set('uWetnessScale', wetness.scale);
    this.set('uWetnessThreshold', wetness.threshold);
    this.set('uWetnessDarken', wetness.darken);
    this.set('uWetnessSpecular', wetness.specular);
    this.set('uWetnessShininess', wetness.shininess);
    this.set('uWetnessSaturation', wetness.saturation);
    this.set('uWetnessRimPower', wetness.rimPower);
  }

  public update(delta: number): void {
    const time = this.uniforms.uBedTime;
    if (time) {
      time.value =
        ((time.value as number) + delta * TERRAIN.material.bed.timeRate) % 1000;
    }
  }

  public destroy(): void {
    this.material.dispose();
    this.meshMaterial.dispose();
    this.shoreMap.dispose();
  }

  private createUniforms(
    setup: TerrainMaterialSetup,
  ): Record<string, THREE.IUniform> {
    const uniforms: Record<string, THREE.IUniform> = {
      ...setup.sea,
      uDirtColor1: { value: new THREE.Color() },
      uDirtColor2: { value: new THREE.Color() },
      uDirtStrength: { value: 0 },
      uStoneColor: { value: new THREE.Color() },
      uDirtParams: { value: new THREE.Vector4() },
      uDirtScales: { value: new THREE.Vector4() },
      uStoneCluster: { value: new THREE.Vector2() },
      uRockColor1: { value: new THREE.Color() },
      uRockColor2: { value: new THREE.Color() },
      uShoreRockCut: { value: 0 },
      uCliffColorMap: { value: setup.cliffAlbedo },
      uCliffNormalMap: { value: setup.cliffNormal },
      uCliffAoMap: { value: setup.cliffAo },
      uCliffTiling: { value: 0 },
      uCliffColorStrength: { value: 0 },
      uCliffNormalStrength: { value: 0 },
      uCliffAoStrength: { value: 0 },
      uSandColor1: { value: new THREE.Color() },
      uSandColor2: { value: new THREE.Color() },
      uSandColorMap: { value: setup.sandAlbedo },
      uSandNormalMap: { value: setup.sandNormal },
      uSandAoMap: { value: setup.sandAo },
      uSandTiling: { value: 0 },
      uSandColorStrength: { value: 0 },
      uSandNormalStrength: { value: 0 },
      uSandAoStrength: { value: 0 },
      uSandDepthFade: { value: 0 },
      uShoreMap: { value: this.shoreMap },
      uShoreDistanceRange: { value: TERRAIN.material.shoreDistanceRange },
      uUnderwaterShallow: { value: new THREE.Color() },
      uUnderwaterDeep: { value: new THREE.Color() },
      uUnderwaterDepthRange: { value: 0 },
      uWaterlineBlend: { value: 0 },
      uBedTime: { value: 0 },
      uBedStone: { value: new THREE.Vector4() },
      uBedRefract: { value: 0 },
      uBedStoneDensity: { value: 0 },
      uRainIntensity: { value: 0 },
      uWetnessScale: { value: 0 },
      uWetnessThreshold: { value: 0 },
      uWetnessDarken: { value: 0 },
      uWetnessSpecular: { value: 0 },
      uWetnessShininess: { value: 0 },
      uWetnessSaturation: { value: 0 },
      uWetnessRimPower: { value: 0 },
      uAlbedoProbe: { value: 0 },
    };
    for (const name of TerrainMaterial.SHARED_WITH_GRASS) {
      const shared = setup.grassUniforms[name];
      if (!shared) throw new Error(`Grass uniform "${name}" is missing`);
      uniforms[name] = shared;
    }
    return uniforms;
  }

  private createMaterial(meshSlope: boolean): THREE.MeshLambertMaterial {
    const material = new THREE.MeshLambertMaterial({ side: THREE.FrontSide });
    if (meshSlope) {
      material.defines = {
        TERRAIN_MESH_SLOPE: '',
        MOSS_CREEP_SCALE: MOSS.creepScale.toFixed(3),
        MOSS_CREEP: MOSS.creep.toFixed(3),
        MOSS_GRAIN_SCALE: MOSS.grainScale.toFixed(3),
        MOSS_GRAIN_LIGHT: MOSS.grainLight.toFixed(3),
      };
    }
    material.onBeforeCompile = (shader): void => {
      Object.assign(shader.uniforms, this.uniforms);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>\n${vertexPars}`)
        .replace(
          '#include <worldpos_vertex>',
          `#include <worldpos_vertex>\n${vertex}`,
        );
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\n${fragmentPars}`)
        .replace('#include <color_fragment>', color)
        .replace('#include <normal_fragment_begin>', normal);
    };
    const cacheKey = meshSlope
      ? TerrainMaterial.MESH_CACHE_KEY
      : TerrainMaterial.CACHE_KEY;
    material.customProgramCacheKey = (): string => cacheKey;
    return material;
  }

  private set(name: string, value: number): void {
    const uniform = this.uniforms[name];
    if (uniform) uniform.value = value;
  }

  private color(name: string, hex: number): void {
    (this.uniforms[name]?.value as THREE.Color).setHex(hex);
  }

  private static createShoreMap({
    shoreDistance,
    cliffs,
    mounds,
  }: TerrainMaterialSetup): THREE.DataTexture {
    const size = TERRAIN.resolution;
    const cliffSize = Math.sqrt(cliffs.length);
    const step = cliffSize / size;
    const distances = new Uint8Array(shoreDistance);
    const data = new Uint8Array(size * size * 4);
    for (let row = 0; row < size; row++) {
      const cliffRow = Math.floor(row * step) * cliffSize;
      for (let column = 0; column < size; column++) {
        const texel = row * size + column;
        data[texel * 4] = distances[texel] ?? 0;
        data[texel * 4 + 1] = cliffs[cliffRow + Math.floor(column * step)] ?? 0;
        data[texel * 4 + 2] = mounds[texel * 2] ?? 0;
        data[texel * 4 + 3] = mounds[texel * 2 + 1] ?? 0;
      }
    }
    const texture = new THREE.DataTexture(data, size, size);
    texture.minFilter = THREE.LinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.needsUpdate = true;
    return texture;
  }
}
