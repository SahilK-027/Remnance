import * as THREE from 'three';
import { BONKIES } from '../../../Config/bonkies';
import fragmentShader from '../../../Shaders/Bonkies/eyeGlow.frag';
import vertexShader from '../../../Shaders/Bonkies/eyeGlow.vert';
import emissive from '../../../Shaders/Patches/BonkieEyes/emissive.glsl';
import fragmentPars from '../../../Shaders/Patches/BonkieEyes/fragmentPars.glsl';
import mapFragment from '../../../Shaders/Patches/BonkieEyes/map.glsl';
import type { BonkieEyeSpot } from '../../../Types/bonkies';
import { extendShader, type ShaderSource } from '../../Utils/shaderPatch';

export default class BonkieEyes {
  private static readonly CORNERS = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ] as const;

  private readonly light: THREE.IUniform<number>; // 1 lit, 0 out
  private readonly head: THREE.IUniform<THREE.Matrix4>;
  private readonly power: THREE.IUniform<number>;
  private readonly ground: THREE.IUniform<number>;
  private readonly geometry: THREE.BufferGeometry;
  private readonly material: THREE.ShaderMaterial;

  public readonly mesh: THREE.Mesh; // a soft card before each eye, drawn as its glow

  public constructor(spots: readonly BonkieEyeSpot[]) {
    this.light = { value: 1 };
    this.head = { value: new THREE.Matrix4() };
    this.power = { value: 0 };
    this.ground = { value: 0 };
    this.geometry = BonkieEyes.createCards(spots);
    this.material = this.createMaterial();
    this.mesh = new THREE.Mesh(this.geometry, this.material);
    this.mesh.renderOrder = BONKIES.eyes.renderOrder;
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
  }

  public get level(): number {
    return this.light.value;
  }

  public set level(share: number) {
    this.light.value = share;
  }

  public set night(share: number) {
    const { day, night } = BONKIES.eyes.power;
    this.power.value = THREE.MathUtils.lerp(day, night, share);
  }

  public attach(material: THREE.Material): void {
    extendShader(material, 'bonkie-eyes', this.patch);
  }

  public update(head: THREE.Matrix4 | null, ground: number): void {
    this.mesh.visible = head !== null && this.light.value > 0.01;
    if (!head) return;
    this.head.value.copy(head);
    this.ground.value = ground;
  }

  public destroy(): void {
    this.mesh.removeFromParent();
    this.geometry.dispose();
    this.material.dispose();
  }

  private static createCards(
    spots: readonly BonkieEyeSpot[],
  ): THREE.BufferGeometry {
    const corners: number[] = [];
    const eyes: number[] = [];
    const outward: number[] = [];
    const indices: number[] = [];
    spots.forEach(({ position, normal }, i) => {
      for (const [x, y] of BonkieEyes.CORNERS) {
        corners.push(x, y, 0);
        eyes.push(...position.toArray());
        outward.push(...normal.toArray());
      }
      indices.push(...[0, 1, 2, 0, 2, 3].map((corner) => corner + i * 4));
    });
    const cards = new THREE.BufferGeometry();
    for (const [name, values] of [
      ['position', corners],
      ['aEye', eyes],
      ['aOutward', outward],
    ] as const)
      cards.setAttribute(name, new THREE.Float32BufferAttribute(values, 3));
    cards.setIndex(indices);
    return cards;
  }

  private createMaterial(): THREE.ShaderMaterial {
    const { cardSize, wideColor, coreColor } = BONKIES.eyes;
    return new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms: {
        uHead: this.head,
        uPower: this.power,
        uEyes: this.light,
        uGround: this.ground,
        uSize: { value: cardSize },
        uWideColor: { value: new THREE.Color(wideColor) },
        uCoreColor: { value: new THREE.Color(coreColor) },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
  }

  private readonly patch = (shader: ShaderSource): void => {
    const { spots, size, textureSize, glow } = BONKIES.eyes;
    shader.uniforms.uEyes = this.light;
    shader.uniforms.uEyeSpots = { value: new THREE.Vector4(...spots) };
    shader.uniforms.uEyeSize = { value: new THREE.Vector2(...size) };
    shader.uniforms.uTextureSize = { value: textureSize };
    shader.uniforms.uEyeGlow = { value: glow };
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${fragmentPars}`)
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>\n${mapFragment}`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>\n${emissive}`,
      );
  };
}
