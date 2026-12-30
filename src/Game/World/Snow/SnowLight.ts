import * as THREE from 'three';
import { TERRAIN } from '../../../Config/terrain';
import { SNOW_MOUNDS } from '../../../Config/trails';
import fragmentPars from '../../../Shaders/Patches/SnowLight/fragmentPars.glsl';
import output from '../../../Shaders/Patches/SnowLight/output.glsl';
import sun from '../../../Shaders/Patches/SnowLight/sun.glsl';
import vertex from '../../../Shaders/Patches/SnowLight/vertex.glsl';
import vertexPars from '../../../Shaders/Patches/SnowLight/vertexPars.glsl';
import type { SnowLightSetup, SnowSurface } from '../../../Types/trails';
import { extendShader } from '../../Utils/shaderPatch';

export default class SnowLight {
  private static readonly SUN_LOOP =
    'directionalLight = directionalLights[ i ];';
  private static readonly SUN_LIT = 'RE_Direct( directLight,';

  private readonly uniforms: Record<string, THREE.IUniform>;

  public constructor({ shoreMap, winter }: SnowLightSetup) {
    this.uniforms = {
      uShoreMap: shoreMap,
      uMoundReach: { value: new THREE.Vector2(...SNOW_MOUNDS.reach) },
      uMoundStrength: { value: SNOW_MOUNDS.strength },
      uTerrainSize: { value: TERRAIN.width },
      uSnowWinter: winter,
    };
  }

  public attach(material: THREE.Material, surface: SnowSurface): void {
    const lights = SnowLight.createLights();
    if (surface !== 'ground')
      material.defines = {
        ...material.defines,
        [surface === 'grass' ? 'SNOW_ON_GRASS' : 'SNOW_ON_COVER']: '',
      };
    extendShader(material, 'snowLight', (shader) => {
      Object.assign(shader.uniforms, this.uniforms);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>\n${vertexPars}`)
        .replace(
          '#include <project_vertex>',
          `#include <project_vertex>\n${vertex}`,
        );
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <lights_fragment_begin>', lights)
        .replace(
          '#include <lights_pars_begin>',
          `#include <lights_pars_begin>\n${fragmentPars}`,
        )
        .replace(
          '#include <opaque_fragment>',
          `${output}\n#include <opaque_fragment>`,
        );
    });
  }

  private static createLights(): string {
    const { lights_fragment_begin: lights } = THREE.ShaderChunk;
    const at = lights.indexOf(
      SnowLight.SUN_LIT,
      lights.indexOf(SnowLight.SUN_LOOP),
    );
    if (at < 0) throw new Error('The light code of three.js has changed');
    return `${lights.slice(0, at)}\n${sun}\n${lights.slice(at)}`;
  }
}
