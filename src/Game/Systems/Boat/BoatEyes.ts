import * as THREE from 'three';
import { BOAT } from '../../../Config/boat';
import { WATER } from '../../../Config/water';
import fragmentShader from '../../../Shaders/Bonkies/eyeGlow.frag';
import vertexShader from '../../../Shaders/Bonkies/eyeGlow.vert';
import emissive from '../../../Shaders/Patches/BoatEyes/emissive.glsl';
import fragmentPars from '../../../Shaders/Patches/BoatEyes/fragmentPars.glsl';
import vertex from '../../../Shaders/Patches/BoatEyes/vertex.glsl';
import vertexPars from '../../../Shaders/Patches/BoatEyes/vertexPars.glsl';
import { extendShader, type ShaderSource } from '../../Utils/shaderPatch';

export default class BoatEyes {
  private static readonly CORNERS = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ] as const;

  private readonly glow: THREE.IUniform<number>;
  private readonly spill: THREE.IUniform<number>;
  private readonly power: THREE.IUniform<number>;
  private readonly geometry: THREE.BufferGeometry;
  private readonly material: THREE.ShaderMaterial;
  private readonly mesh: THREE.Mesh; // a soft card before each eye, drawn as its glow

  public constructor(hull: THREE.Mesh) {
    this.glow = { value: 0 };
    this.spill = { value: 0 };
    this.power = { value: 0 };
    this.geometry = BoatEyes.createCards();
    this.material = this.createMaterial(hull);
    this.mesh = new THREE.Mesh(this.geometry, this.material);
    this.mesh.renderOrder = BOAT.eyes.renderOrder;
    hull.add(this.mesh);
    for (const material of [hull.material].flat())
      extendShader(material, 'boat-eyes', this.patch);
  }

  public update(night: number): void {
    const { glow, spill, halo } = BOAT.eyes;
    this.glow.value = glow * night;
    this.spill.value = spill * night;
    this.power.value = halo * night;
  }

  public destroy(): void {
    this.mesh.removeFromParent();
    this.geometry.dispose();
    this.material.dispose();
  }

  private static createCards(): THREE.BufferGeometry {
    const [along, up, side] = BOAT.eyes.position;
    const corners: number[] = [];
    const eyes: number[] = [];
    const outward: number[] = [];
    for (const way of [1, -1])
      for (const [x, y] of BoatEyes.CORNERS) {
        corners.push(x, y, 0);
        eyes.push(along, up, side * way);
        outward.push(0, 0, way);
      }
    const cards = new THREE.BufferGeometry();
    for (const [name, values] of [
      ['position', corners],
      ['aEye', eyes],
      ['aOutward', outward],
    ] as const)
      cards.setAttribute(name, new THREE.Float32BufferAttribute(values, 3));
    cards.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]);
    cards.boundingSphere = new THREE.Sphere(
      new THREE.Vector3(along, up, 0),
      side + BOAT.eyes.haloSize,
    );
    return cards;
  }

  private createMaterial(hull: THREE.Object3D): THREE.ShaderMaterial {
    const { haloSize, color } = BOAT.eyes;
    return new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms: {
        uHead: { value: hull.matrixWorld },
        uPower: this.power,
        uEyes: { value: 1 },
        uGround: { value: WATER.level },
        uSize: { value: haloSize },
        uWideColor: { value: new THREE.Color(color) },
        uCoreColor: { value: new THREE.Color(color) },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
  }

  private readonly patch = (shader: ShaderSource): void => {
    const { position, size, color, coreColor, spillReach } = BOAT.eyes;
    Object.assign(shader.uniforms, {
      uEye: { value: new THREE.Vector3(...position) },
      uEyeSize: { value: new THREE.Vector2(...size) },
      uEyeColor: { value: new THREE.Color(color) },
      uEyeCore: { value: new THREE.Color(coreColor) },
      uEyeGlow: this.glow,
      uEyeSpill: this.spill,
      uSpillReach: { value: spillReach },
    });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${vertexPars}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${vertex}`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${fragmentPars}`)
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>\n${emissive}`,
      );
  };
}
