import * as THREE from 'three';
import { GLIDER } from '../../../Config/glider';
import normal from '../../../Shaders/Patches/GliderCloth/normal.glsl';
import vertex from '../../../Shaders/Patches/GliderCloth/vertex.glsl';
import vertexPars from '../../../Shaders/Patches/GliderCloth/vertexPars.glsl';
import type { GliderClothParams } from '../../../Types/glider';
import { extendShader, type ShaderSource } from '../../Utils/shaderPatch';

export default class GliderCloth {
  private readonly wind: THREE.IUniform<THREE.Vector3>;
  private strength: number;

  public readonly params: GliderClothParams;

  public constructor(canopy: THREE.Object3D) {
    this.wind = { value: new THREE.Vector3() };
    this.strength = 0;
    this.params = GliderCloth.defaultParams();
    this.setMaterials(canopy);
  }

  public resetParams(): void {
    Object.assign(this.params, GliderCloth.defaultParams());
  }

  public update(delta: number, speed: number): void {
    const { cruiseSpeed, maxStrength, ease, flowWrap } = GLIDER.cloth;
    const wanted = Math.min(maxStrength, speed / cruiseSpeed);
    this.strength += (wanted - this.strength) * (1 - Math.exp(-ease * delta));

    const { billow, flutter, rate } = this.params;
    const wind = this.wind.value;
    wind.set(
      (wind.x + rate * this.strength * delta) % flowWrap,
      billow * this.strength,
      flutter * this.strength,
    );
  }

  private setMaterials(canopy: THREE.Object3D): void {
    const materials = new Set<THREE.Material>();
    canopy.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      const mesh = child as THREE.Mesh;
      for (const material of [mesh.material].flat()) materials.add(material);
    });
    for (const material of materials)
      extendShader(material, 'gliderCloth', this.patch);
  }

  private readonly patch = (shader: ShaderSource): void => {
    shader.uniforms.uClothWind = this.wind;
    shader.vertexShader = shader.vertexShader
      .replace('void main() {', `${vertexPars}\nvoid main() {`)
      .replace(
        '#include <beginnormal_vertex>',
        `#include <beginnormal_vertex>\n${normal}`,
      )
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${vertex}`);
  };

  private static defaultParams(): GliderClothParams {
    const { billow, flutter, rate } = GLIDER.cloth;
    return { billow, flutter, rate };
  }
}
