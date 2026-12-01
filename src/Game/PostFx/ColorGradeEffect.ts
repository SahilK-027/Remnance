import { BlendFunction, Effect } from 'postprocessing';
import * as THREE from 'three';
import fragmentShader from '../../Shaders/PostFx/grade.frag';

export default class ColorGradeEffect extends Effect {
  private static readonly LUMA = new THREE.Vector3(0.2126, 0.7152, 0.0722);

  private readonly shadowTint: THREE.Color;
  private readonly highlightTint: THREE.Color;

  public constructor() {
    const shadowTint = new THREE.Color(1, 1, 1);
    const highlightTint = new THREE.Color(1, 1, 1);
    super('ColorGradeEffect', fragmentShader, {
      blendFunction: BlendFunction.NORMAL,
      uniforms: new Map<string, THREE.Uniform>([
        ['uShadowTint', new THREE.Uniform(shadowTint)],
        ['uHighlightTint', new THREE.Uniform(highlightTint)],
        ['uSplit', new THREE.Uniform(0.5)],
        ['uSaturation', new THREE.Uniform(1)],
        ['uContrast', new THREE.Uniform(1)],
        ['uVignette', new THREE.Uniform(0)],
      ]),
    });
    this.shadowTint = shadowTint;
    this.highlightTint = highlightTint;
  }

  public setTints(
    shadowColor: THREE.Color,
    highlightColor: THREE.Color,
    shadowStrength: number,
    highlightStrength: number,
  ): void {
    ColorGradeEffect.setTint(this.shadowTint, shadowColor, shadowStrength);
    ColorGradeEffect.setTint(
      this.highlightTint,
      highlightColor,
      highlightStrength,
    );
  }

  public setLook(
    split: number,
    saturation: number,
    contrast: number,
    vignette: number,
  ): void {
    this.setUniform('uSplit', split);
    this.setUniform('uSaturation', saturation);
    this.setUniform('uContrast', contrast);
    this.setUniform('uVignette', vignette);
  }

  private setUniform(name: string, value: number): void {
    const uniform = this.uniforms.get(name);
    if (uniform) uniform.value = value;
  }

  private static setTint(
    out: THREE.Color,
    color: THREE.Color,
    strength: number,
  ): void {
    const luma = ColorGradeEffect.LUMA;
    const luminance = color.r * luma.x + color.g * luma.y + color.b * luma.z;
    const scale = luminance > 1e-4 ? 1 / luminance : 1;
    out.setRGB(
      1 + (color.r * scale - 1) * strength,
      1 + (color.g * scale - 1) * strength,
      1 + (color.b * scale - 1) * strength,
    );
  }
}
