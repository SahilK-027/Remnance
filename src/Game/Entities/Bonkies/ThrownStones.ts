import * as THREE from 'three';
import fragment from '../../../Shaders/Patches/ThrownStone/fragment.glsl';
import fragmentPars from '../../../Shaders/Patches/ThrownStone/fragmentPars.glsl';
import vertex from '../../../Shaders/Patches/ThrownStone/vertex.glsl';
import vertexPars from '../../../Shaders/Patches/ThrownStone/vertexPars.glsl';
import type { ThrownStone } from '../../../Types/bonkies';
import { seededRandom } from '../../Utils/random';
import { extendShader } from '../../Utils/shaderPatch';
import ThrownPool from './ThrownPool';

export default class ThrownStones {
  private static readonly SHAPE_SEED = 11;
  private static readonly SIDE = 1.3;
  private static readonly UNEVEN = 0.6; // how far a corner may sit off the box
  private static readonly TOP = 0.78; // the top is narrower than the bottom
  private static readonly SPIN = 9;
  private static readonly FIRST_ANGLE = 6;

  private readonly clock: THREE.IUniform<number>;
  private readonly pool: ThrownPool;
  private readonly material: THREE.MeshLambertMaterial;

  public readonly mesh: THREE.Mesh;

  public constructor(most: number, clock: THREE.IUniform<number>) {
    this.clock = clock;
    this.pool = new ThrownPool(most, ThrownStones.createStone(), clock);
    this.material = this.createMaterial();
    this.mesh = new THREE.Mesh(this.pool.geometry, this.material);
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
  }

  public add({
    at,
    velocity,
    size,
    color,
    ground,
    life = 1.6 + Math.random(),
    width = 0.7 + Math.random() * 0.5,
    height = 0.55 + Math.random() * 0.35,
    depth = 0.7 + Math.random() * 0.5,
    rest = size * 0.45,
    wait = 0,
  }: ThrownStone): void {
    const spin = (): number =>
      (Math.random() * 2 - 1) * ThrownStones.SPIN || ThrownStones.SPIN;
    this.pool.write(life + wait, [
      ...[at.x, at.y, at.z, this.clock.value + wait],
      ...[velocity.x, velocity.y, velocity.z, life],
      ...[width * size, height * size, depth * size, ground + rest],
      ...[spin(), spin(), spin(), Math.random() * ThrownStones.FIRST_ANGLE],
      ...[color.r, color.g, color.b, 0],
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

  private static createStone(): THREE.BufferGeometry {
    const { SIDE, UNEVEN, TOP, SHAPE_SEED } = ThrownStones;
    const random = seededRandom(SHAPE_SEED);
    const offsets = Array.from({ length: 8 }, () =>
      [0, 1, 2].map(() => (random() - 0.5) * UNEVEN),
    );
    const stone = new THREE.BoxGeometry(SIDE, SIDE, SIDE);
    const positions = stone.getAttribute('position');
    for (let i = 0; i < positions.count; i++) {
      const x = positions.getX(i);
      const y = positions.getY(i);
      const z = positions.getZ(i);
      const corner = (x > 0 ? 1 : 0) + (y > 0 ? 2 : 0) + (z > 0 ? 4 : 0);
      const [offX = 0, offY = 0, offZ = 0] = offsets[corner] ?? [];
      const share = y > 0 ? TOP : 1;
      positions.setXYZ(i, x * share + offX, y + offY, z * share + offZ);
    }
    stone.deleteAttribute('uv');
    return stone;
  }

  private createMaterial(): THREE.MeshLambertMaterial {
    const material = new THREE.MeshLambertMaterial({ flatShading: true });
    extendShader(material, 'thrown-stone', (shader) => {
      shader.uniforms.uTime = this.clock;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>\n${vertexPars}`)
        .replace('#include <begin_vertex>', vertex);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\n${fragmentPars}`)
        .replace('#include <color_fragment>', fragment);
    });
    return material;
  }
}
