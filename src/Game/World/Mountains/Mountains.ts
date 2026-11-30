import * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { MOUNTAINS } from '../../../Config/mountains';
import fragment from '../../../Shaders/Patches/Mountains/fragment.glsl';
import fragmentPars from '../../../Shaders/Patches/Mountains/fragmentPars.glsl';
import vertex from '../../../Shaders/Patches/Mountains/vertex.glsl';
import vertexPars from '../../../Shaders/Patches/Mountains/vertexPars.glsl';
import type {
  MountainsParams,
  MountainsSetup,
  MountainsUpdate,
} from '../../../Types/mountains';

export default class Mountains {
  private static readonly CACHE_KEY = 'mountains';

  private readonly material: THREE.MeshLambertMaterial;
  private readonly noise: THREE.Data3DTexture;
  private readonly uniforms: {
    readonly uSnowCover: THREE.IUniform<number>;
    readonly uSnowSharpness: THREE.IUniform<number>;
    readonly uSnowNoiseScale: THREE.IUniform<number>;
    readonly uSnowDetailRatio: THREE.IUniform<number>;
    readonly uSnowColor: THREE.IUniform<THREE.Color>;
    readonly uSnowShadowColor: THREE.IUniform<THREE.Color>;
    readonly uRockColor: THREE.IUniform<THREE.Color>;
    readonly uRockDarkColor: THREE.IUniform<THREE.Color>;
    readonly uHazeColor: THREE.IUniform<THREE.Color>;
    readonly uHazeNear: THREE.IUniform<number>;
    readonly uHazeFar: THREE.IUniform<number>;
    readonly uHazeStrength: THREE.IUniform<number>;
    readonly uHazeDesaturate: THREE.IUniform<number>;
    readonly uHazeFlatten: THREE.IUniform<number>;
    readonly uHazeWarmColor: THREE.IUniform<THREE.Color>;
    readonly uHazeSunDirection: THREE.IUniform<THREE.Vector3>;
    readonly uHazeWarmth: THREE.IUniform<number>;
    readonly uHazeBandLow: THREE.IUniform<number>;
    readonly uHazeBandHigh: THREE.IUniform<number>;
    readonly uHazeBandStrength: THREE.IUniform<number>;
    readonly uSnowNoise: THREE.IUniform<THREE.Texture>;
  };

  public readonly params: MountainsParams;
  public readonly group: THREE.Group;

  public constructor({ model, noise }: MountainsSetup) {
    const { snow, haze } = MOUNTAINS;
    this.params = Mountains.defaultParams();
    this.noise = Mountains.createNoise(noise);
    this.uniforms = {
      uSnowCover: { value: snow.coverage },
      uSnowSharpness: { value: snow.sharpness },
      uSnowNoiseScale: { value: snow.noiseScale },
      uSnowDetailRatio: { value: snow.detailRatio },
      uSnowColor: { value: Mountains.linear(snow.colorSnow) },
      uSnowShadowColor: { value: Mountains.linear(snow.colorSnowShadow) },
      uRockColor: { value: Mountains.linear(snow.colorRock) },
      uRockDarkColor: { value: Mountains.linear(snow.colorRockDark) },
      uHazeColor: { value: Mountains.linear(haze.color) },
      uHazeNear: { value: haze.near },
      uHazeFar: { value: haze.far },
      uHazeStrength: { value: haze.strength },
      uHazeDesaturate: { value: haze.desaturate },
      uHazeFlatten: { value: haze.flatten },
      uHazeWarmColor: { value: Mountains.linear(haze.warmColor) },
      uHazeSunDirection: { value: new THREE.Vector3(0, 1, 0) },
      uHazeWarmth: { value: haze.warmth },
      uHazeBandLow: { value: haze.bandLow },
      uHazeBandHigh: { value: haze.bandHigh },
      uHazeBandStrength: { value: haze.bandStrength },
      uSnowNoise: { value: this.noise },
    };
    this.material = new THREE.MeshLambertMaterial();
    this.group = new THREE.Group();

    this.setMaterial();
    this.setMeshes(model);
  }

  public get triangleCount(): number {
    let count = 0;
    this.group.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        const geometry = child.geometry as THREE.BufferGeometry;
        count += (geometry.index?.count ?? 0) / 3;
      }
    });
    return count;
  }

  public applyParams(): void {
    const { params, uniforms } = this;
    uniforms.uSnowCover.value = params.coverage;
    uniforms.uSnowSharpness.value = params.sharpness;
    uniforms.uSnowNoiseScale.value = params.noiseScale;
    uniforms.uHazeNear.value = params.near;
    uniforms.uHazeFar.value = params.far;
    uniforms.uHazeStrength.value = params.strength;
    uniforms.uHazeDesaturate.value = params.desaturate;
    uniforms.uHazeFlatten.value = params.flatten;
    uniforms.uHazeBandStrength.value = params.bandStrength;
    uniforms.uHazeBandLow.value = params.bandLow;
    uniforms.uHazeBandHigh.value = params.bandHigh;
    if (!params.followAtmosphere) {
      uniforms.uHazeColor.value
        .setHex(MOUNTAINS.haze.color)
        .convertSRGBToLinear();
    }
  }

  public resetParams(): void {
    Object.assign(this.params, Mountains.defaultParams());
    this.applyParams();
  }

  public update({
    sunDirection,
    fogColor,
    horizonColor,
  }: MountainsUpdate): void {
    const { haze } = MOUNTAINS;
    const { uniforms, params } = this;
    uniforms.uHazeSunDirection.value.copy(sunDirection);
    const lowSun =
      1 -
      THREE.MathUtils.smoothstep(
        sunDirection.y,
        haze.lowSunStart,
        haze.lowSunEnd,
      );
    uniforms.uHazeWarmth.value = params.warmth * lowSun;
    if (!params.followAtmosphere) return;
    uniforms.uHazeColor.value
      .copy(fogColor)
      .lerp(horizonColor, haze.horizonMix)
      .convertSRGBToLinear();
  }

  public destroy(): void {
    this.group.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        (child.geometry as THREE.BufferGeometry).dispose();
      }
    });
    this.material.dispose();
    this.noise.dispose();
    this.group.removeFromParent();
  }

  private setMaterial(): void {
    this.material.name = Mountains.CACHE_KEY;
    this.material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, this.uniforms);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>\n${vertexPars}`)
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>\n${vertex}`,
        );
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\n${fragmentPars}`)
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>\n${fragment}`,
        );
    };
    this.material.customProgramCacheKey = () => Mountains.CACHE_KEY;
  }

  private setMeshes(model: GLTF): void {
    model.scene.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      const mesh = new THREE.Mesh(child.geometry, this.material);
      mesh.name = child.name;
      mesh.renderOrder = MOUNTAINS.renderOrder;
      mesh.matrixAutoUpdate = false;
      this.group.add(mesh);
    });
  }

  private static defaultParams(): MountainsParams {
    const { snow, haze } = MOUNTAINS;
    return {
      coverage: snow.coverage,
      sharpness: snow.sharpness,
      noiseScale: snow.noiseScale,
      followAtmosphere: haze.followAtmosphere,
      near: haze.near,
      far: haze.far,
      strength: haze.strength,
      desaturate: haze.desaturate,
      flatten: haze.flatten,
      warmth: haze.warmth,
      bandStrength: haze.bandStrength,
      bandLow: haze.bandLow,
      bandHigh: haze.bandHigh,
    };
  }

  private static createNoise(buffer: ArrayBuffer): THREE.Data3DTexture {
    const size = MOUNTAINS.noiseSize;
    const texture = new THREE.Data3DTexture(
      new Uint8Array(buffer),
      size,
      size,
      size,
    );
    texture.format = THREE.RedFormat;
    texture.type = THREE.UnsignedByteType;
    texture.minFilter = THREE.LinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.wrapR = THREE.RepeatWrapping;
    texture.unpackAlignment = 1;
    texture.needsUpdate = true;
    return texture;
  }

  private static linear(hex: number): THREE.Color {
    return new THREE.Color(hex).convertSRGBToLinear();
  }
}
