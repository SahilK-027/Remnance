import * as THREE from 'three';
import clodFragment from '../../../Shaders/Patches/ThrownPuff/clod.glsl';
import fragmentPars from '../../../Shaders/Patches/ThrownPuff/fragmentPars.glsl';
import hazeFragment from '../../../Shaders/Patches/ThrownPuff/haze.glsl';
import vertex from '../../../Shaders/Patches/ThrownPuff/vertex.glsl';
import vertexPars from '../../../Shaders/Patches/ThrownPuff/vertexPars.glsl';
import type { ThrownPuff } from '../../../Types/bonkies';
import { extendShader } from '../../Utils/shaderPatch';
import ThrownPool from './ThrownPool';

export default class ThrownPuffs {
  private static readonly SHAPES = 4; // clods drawn side by side on the texture
  private static readonly CORNER = 0.2071; // half a side of the octagon that fits the card

  private readonly clock: THREE.IUniform<number>;
  private readonly pool: ThrownPool;
  private readonly material: THREE.MeshLambertMaterial;

  public readonly mesh: THREE.Mesh;

  public constructor(
    most: number,
    isSoft: boolean,
    clods: THREE.Texture,
    clock: THREE.IUniform<number>,
  ) {
    this.clock = clock;
    this.pool = new ThrownPool(most, ThrownPuffs.createCard(), clock);
    this.material = this.createMaterial(isSoft, clods);
    this.mesh = new THREE.Mesh(this.pool.geometry, this.material);
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
  }

  public add({
    at,
    velocity,
    size,
    life,
    color,
    drag = 1.5,
    fall = 0,
    grow = 0.6,
    stretch = 0,
    alpha = 1,
  }: ThrownPuff): void {
    const angle = Math.random() - 0.5;
    const spin = Math.random() * 2 - 1;
    const shape = Math.floor(Math.random() * ThrownPuffs.SHAPES);
    this.pool.write(life, [
      ...[at.x, at.y, at.z, this.clock.value],
      ...[velocity.x, velocity.y, velocity.z, life],
      ...[size, angle, spin, shape],
      ...[fall, drag, stretch, grow],
      ...[color.r, color.g, color.b, alpha],
    ]);
  }

  public update(): void {
    this.pool.update(this.mesh);
  }

  public destroy(): void {
    this.mesh.removeFromParent();
    this.pool.destroy();
    this.material.dispose();
  }

  private static createCard(): THREE.BufferGeometry {
    const far = 0.5;
    const near = ThrownPuffs.CORNER;
    const corners = [
      [far, near],
      [near, far],
      [-near, far],
      [-far, near],
      [-far, -near],
      [-near, -far],
      [near, -far],
      [far, -near],
    ] as const;
    const card = new THREE.BufferGeometry();
    card.setAttribute(
      'position',
      new THREE.Float32BufferAttribute(
        corners.flatMap(([x, y]) => [x, y, 0]),
        3,
      ),
    );
    card.setAttribute(
      'normal',
      new THREE.Float32BufferAttribute(
        corners.flatMap(() => [0, 1, 0]),
        3,
      ),
    );
    card.setAttribute(
      'uv',
      new THREE.Float32BufferAttribute(
        corners.flatMap(([x, y]) => [x + 0.5, y + 0.5]),
        2,
      ),
    );
    card.setIndex([0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 5, 0, 5, 6, 0, 6, 7]);
    return card;
  }

  private createMaterial(
    isSoft: boolean,
    clods: THREE.Texture,
  ): THREE.MeshLambertMaterial {
    const material = new THREE.MeshLambertMaterial({
      transparent: isSoft,
      depthWrite: !isSoft,
    });
    extendShader(material, isSoft ? 'thrown-haze' : 'thrown-clod', (shader) => {
      shader.uniforms.uTime = this.clock;
      shader.uniforms.uClods = { value: clods };
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>\n${vertexPars}`)
        .replace('#include <begin_vertex>', vertex);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\n${fragmentPars}`)
        .replace(
          '#include <color_fragment>',
          isSoft ? hazeFragment : clodFragment,
        );
    });
    return material;
  }
}
