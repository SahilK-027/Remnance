import * as THREE from 'three';
import { WATER } from '../../../Config/water';
import band from '../../../Shaders/Patches/Waterline/band.glsl';
import bandPars from '../../../Shaders/Patches/Waterline/bandPars.glsl';
import blend from '../../../Shaders/Patches/Waterline/blend.glsl';
import foam from '../../../Shaders/Patches/Waterline/foam.glsl';
import normal from '../../../Shaders/Patches/Waterline/normal.glsl';
import underwater from '../../../Shaders/Patches/Waterline/underwater.glsl';
import underwaterPars from '../../../Shaders/Patches/Waterline/underwaterPars.glsl';
import vertexPars from '../../../Shaders/Patches/Waterline/vertexPars.glsl';
import worldPosition from '../../../Shaders/Patches/Waterline/worldPosition.glsl';
import { extendShader, type ShaderSource } from '../../Utils/shaderPatch';

export default class Waterline {
  public static readonly DRY_LEVEL = -1e5; // far below everything, so nothing looks wet

  private static readonly CLOCK_WRAP = 1000; // keeps the wobble clock precise

  private readonly patched: WeakSet<THREE.Material>;

  public readonly uniforms: Record<string, THREE.IUniform>;

  public constructor(
    foamColor: THREE.IUniform<THREE.Color>,
    shared: Record<string, THREE.IUniform> | null = null,
  ) {
    this.patched = new WeakSet();
    this.uniforms = {
      uWaterlineLevel: { value: WATER.level },
      uWaterlineTime: { value: 0 },
      uWaterlineColor: { value: new THREE.Color() },
      uWaterlineWidth: { value: 0 },
      uWaterlineIntensity: { value: 0 },
      uWaterlineGlow: { value: 0 },
      uWobbleAmplitude: { value: 0 },
      uWobbleFrequency: { value: 0 },
      uWobbleSpeed: { value: 0 },
      uFoamSharpness: { value: 0 },
      uFoamColor: foamColor,
      uOutdoors: { value: 1 },
      uUnderwaterTint: { value: new THREE.Color() },
      uUnderwaterDarkness: { value: 0 },
      uUnderwaterTransition: { value: 0 },
    };
    if (shared)
      Object.assign(this.uniforms, shared, this.ownUniforms(foamColor));
    else this.applyDefaults();
  }

  public set level(level: number) {
    this.set('uWaterlineLevel', level);
  }

  public fork(foamColor: THREE.IUniform<THREE.Color>): Waterline {
    return new Waterline(foamColor, this.uniforms);
  }

  public attach(root: THREE.Object3D): void {
    this.forEachMaterial(root, (material) => {
      extendShader(material, 'waterline', this.patchBand);
    });
  }

  public attachUnderwater(root: THREE.Object3D): void {
    this.forEachMaterial(root, (material) => {
      extendShader(material, 'underwater', this.patchUnderwater);
    });
  }

  public enterHall(level: number): void {
    this.set('uWaterlineLevel', level);
    this.set('uOutdoors', 0);
  }

  public leaveHall(): void {
    this.set('uWaterlineLevel', WATER.level);
    this.set('uOutdoors', 1);
  }

  public applyDefaults(): void {
    const { waterline, underwater: below } = WATER;
    const uniforms = this.uniforms;
    (uniforms.uWaterlineColor?.value as THREE.Color).setHex(waterline.color);
    this.set('uWaterlineWidth', waterline.width);
    this.set('uWaterlineIntensity', waterline.intensity);
    this.set('uWaterlineGlow', waterline.glow);
    this.set('uWobbleAmplitude', waterline.wobbleAmplitude);
    this.set('uWobbleFrequency', waterline.wobbleFrequency);
    this.set('uWobbleSpeed', waterline.wobbleSpeed);
    this.set('uFoamSharpness', waterline.foamSharpness);
    (uniforms.uUnderwaterTint?.value as THREE.Color).setHex(below.tint);
    this.set('uUnderwaterDarkness', below.darkness);
    this.set('uUnderwaterTransition', below.transition);
  }

  public update(delta: number): void {
    const clock = this.uniforms.uWaterlineTime as THREE.IUniform<number>;
    clock.value = (clock.value + delta) % Waterline.CLOCK_WRAP;
  }

  private readonly patchBand = (shader: ShaderSource): void => {
    this.patchVertex(shader);
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\n${underwaterPars}\n${bandPars}`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>\n${band}\n${blend}`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>\n${normal}`,
      )
      .replace(
        '#include <dithering_fragment>',
        `#include <dithering_fragment>\n${underwater}\n${foam}`,
      );
  };

  private readonly patchUnderwater = (shader: ShaderSource): void => {
    this.patchVertex(shader);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${underwaterPars}`)
      .replace(
        '#include <dithering_fragment>',
        `#include <dithering_fragment>\nfloat waterlineSurface = uWaterlineLevel;\n${underwater}`,
      );
  };

  private ownUniforms(
    foamColor: THREE.IUniform<THREE.Color>,
  ): Record<string, THREE.IUniform> {
    return {
      uWaterlineLevel: { value: WATER.level },
      uOutdoors: { value: 1 },
      uFoamColor: foamColor,
    };
  }

  private patchVertex(shader: ShaderSource): void {
    Object.assign(shader.uniforms, this.uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${vertexPars}`)
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>\n${worldPosition}`,
      );
  }

  private forEachMaterial(
    root: THREE.Object3D,
    visit: (material: THREE.Material) => void,
  ): void {
    root.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      const material = child.material as THREE.Material | THREE.Material[];
      for (const entry of Array.isArray(material) ? material : [material]) {
        if (this.patched.has(entry)) continue;
        this.patched.add(entry);
        visit(entry);
      }
    });
  }

  private set(name: string, value: number): void {
    const uniform = this.uniforms[name];
    if (uniform) uniform.value = value;
  }
}
