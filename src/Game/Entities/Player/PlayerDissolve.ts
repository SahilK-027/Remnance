import * as THREE from 'three';
import { SHRINE_RENDER_ORDER, SHRINE_TRAVEL } from '../../../Config/shrines';
import fragment from '../../../Shaders/Patches/PlayerDissolve/fragment.glsl';
import fragmentPars from '../../../Shaders/Patches/PlayerDissolve/fragmentPars.glsl';
import vertex from '../../../Shaders/Patches/PlayerDissolve/vertex.glsl';
import vertexPars from '../../../Shaders/Patches/PlayerDissolve/vertexPars.glsl';
import gatherFragment from '../../../Shaders/Shrine/gather.frag';
import gatherVertex from '../../../Shaders/Shrine/gather.vert';
import { pointScale } from '../../Utils/pointScale';
import { extendShader } from '../../Utils/shaderPatch';

export default class PlayerDissolve {
  private static readonly START_SCALE = 500;
  private static readonly WARM_HUE = 0.14;

  private readonly burn: THREE.IUniform<number>;
  private readonly theme: THREE.IUniform<THREE.Color>;
  private readonly hot: THREE.IUniform<THREE.Color>;
  private readonly shape: THREE.IUniform<THREE.Vector3>;
  private readonly geometry: THREE.BufferGeometry;
  private readonly material: THREE.ShaderMaterial;
  private readonly motes: THREE.Points;
  private readonly gatherUniforms: {
    uProgress: THREE.IUniform<number>;
    uTime: THREE.IUniform<number>;
    uSize: THREE.IUniform<number>;
    uScale: THREE.IUniform<number>;
    uTheme: THREE.IUniform<THREE.Color>;
    uCore: THREE.IUniform<THREE.Color>;
    uBoost: THREE.IUniform<number>;
  };

  public constructor(root: THREE.Object3D) {
    const { burn, motes } = SHRINE_TRAVEL;
    this.burn = { value: 0 };
    this.theme = { value: new THREE.Color() };
    this.hot = { value: new THREE.Color() };
    this.shape = {
      value: new THREE.Vector3(burn.edge, burn.scale, burn.glow),
    };
    this.gatherUniforms = {
      uProgress: { value: 0 },
      uTime: { value: 0 },
      uSize: { value: motes.size },
      uScale: { value: PlayerDissolve.START_SCALE },
      uTheme: { value: new THREE.Color() },
      uCore: { value: new THREE.Color() },
      uBoost: { value: motes.boost },
    };
    this.geometry = PlayerDissolve.createMotes();
    this.material = new THREE.ShaderMaterial({
      uniforms: this.gatherUniforms,
      vertexShader: gatherVertex,
      fragmentShader: gatherFragment,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.motes = new THREE.Points(this.geometry, this.material);
    this.motes.frustumCulled = false;
    this.motes.visible = false;
    this.motes.renderOrder = SHRINE_RENDER_ORDER.dissolveMotes;
    root.add(this.motes);
    this.cover(root);
  }

  public get amount(): number {
    return this.burn.value;
  }

  public set amount(burn: number) {
    this.burn.value = burn;
  }

  public cover(root: THREE.Object3D): void {
    root.traverse((child) => {
      if (
        child instanceof THREE.Mesh &&
        child.material instanceof THREE.Material
      ) {
        this.patch(child.material);
      }
    });
  }

  public setColor(color: number): void {
    const lightness = SHRINE_TRAVEL.themeLightness;
    const hsl = { h: 0, s: 0, l: 0 };
    new THREE.Color(color).getHSL(hsl);
    this.theme.value.setHSL(
      hsl.h,
      1,
      THREE.MathUtils.clamp(hsl.l, lightness[0], lightness[1]),
    );
    const { hueTurn, hotLightness } = SHRINE_TRAVEL.burn;
    const toward =
      THREE.MathUtils.euclideanModulo(
        PlayerDissolve.WARM_HUE - hsl.h + 0.5,
        1,
      ) - 0.5;
    this.hot.value.setHSL(
      hsl.h + THREE.MathUtils.clamp(toward, -hueTurn, hueTurn),
      1,
      hotLightness,
    );
    this.gatherUniforms.uTheme.value.copy(this.theme.value);
    this.gatherUniforms.uCore.value
      .copy(this.theme.value)
      .lerp(this.hot.value, SHRINE_TRAVEL.coreLift);
  }

  public setGather(progress: number, elapsed: number): void {
    this.motes.visible = progress > 0 && progress < 1;
    this.gatherUniforms.uProgress.value = progress;
    this.gatherUniforms.uTime.value = elapsed;
  }

  public resize(height: number, dpr: number): void {
    this.gatherUniforms.uScale.value = pointScale(height, dpr);
  }

  public destroy(): void {
    this.motes.removeFromParent();
    this.geometry.dispose();
    this.material.dispose();
  }

  private patch(material: THREE.Material): void {
    extendShader(material, 'dissolve', (shader) => {
      shader.uniforms.uBurn = this.burn;
      shader.uniforms.uBurnHot = this.hot;
      shader.uniforms.uBurnTheme = this.theme;
      shader.uniforms.uBurnShape = this.shape;
      shader.vertexShader = shader.vertexShader
        .replace('void main() {', `${vertexPars}\nvoid main() {`)
        .replace('#include <fog_vertex>', `#include <fog_vertex>\n${vertex}`);
      shader.fragmentShader = shader.fragmentShader
        .replace('void main() {', `${fragmentPars}\nvoid main() {`)
        .replace(
          '#include <dithering_fragment>',
          `${fragment}\n#include <dithering_fragment>`,
        );
    });
  }

  private static createMotes(): THREE.BufferGeometry {
    const { motes } = SHRINE_TRAVEL;
    const between = ([low, high]: readonly [number, number]): number =>
      THREE.MathUtils.lerp(low, high, Math.random());
    const orbit = new Float32Array(motes.count * 4);
    const rise = new Float32Array(motes.count * 4);
    const twinkle = new Float32Array(motes.count * 2);
    for (let i = 0; i < motes.count; i++) {
      orbit.set(
        [
          Math.random() * Math.PI * 2,
          between(motes.radius),
          between(motes.swirl),
          between(motes.startHeight),
        ],
        i * 4,
      );
      rise.set(
        [
          between(motes.rise),
          Math.random() * motes.stagger,
          between(motes.scale),
          Math.random() * Math.PI * 2,
        ],
        i * 4,
      );
      twinkle.set([between(motes.twinkle), i % 4 === 0 ? 1 : 0], i * 2);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute(
      'position',
      new THREE.BufferAttribute(new Float32Array(motes.count * 3), 3),
    );
    geometry.setAttribute('aOrbit', new THREE.BufferAttribute(orbit, 4));
    geometry.setAttribute('aRise', new THREE.BufferAttribute(rise, 4));
    geometry.setAttribute('aTwinkle', new THREE.BufferAttribute(twinkle, 2));
    return geometry;
  }
}
