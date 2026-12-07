import * as THREE from 'three';
import { LANDING_DUST } from '../../../Config/landingDust';
import puffColor from '../../../Shaders/Patches/LandingDust/puffColor.glsl';
import puffFragmentPars from '../../../Shaders/Patches/LandingDust/puffFragmentPars.glsl';
import puffVertex from '../../../Shaders/Patches/LandingDust/puffVertex.glsl';
import puffVertexPars from '../../../Shaders/Patches/LandingDust/puffVertexPars.glsl';
import type { PuffSpawn } from '../../../Types/dust';

export default class DustPuffs {
  private static readonly DEAD_BIRTH = -1e6; // s, keeps an unused slot outside its life
  private static readonly SEED_RANGE = 100;
  private static readonly VALUE_JITTER = 0.12; // per-puff brightness spread so overlaps separate

  private readonly spawnPosition: THREE.InstancedBufferAttribute;
  private readonly velocity: THREE.InstancedBufferAttribute;
  private readonly timing: THREE.InstancedBufferAttribute;
  private readonly shape: THREE.InstancedBufferAttribute;
  private readonly color: THREE.InstancedBufferAttribute;
  private readonly geometry: THREE.InstancedBufferGeometry;
  private readonly material: THREE.MeshLambertMaterial;
  private readonly uniforms: {
    readonly uTime: THREE.IUniform<number>;
    readonly uDrag: THREE.IUniform<number>;
    readonly uRise: THREE.IUniform<number>;
  };
  private head: number;
  private dirty: boolean;

  public readonly mesh: THREE.Mesh;

  public constructor(bands: Record<string, THREE.IUniform<number>>) {
    const count = LANDING_DUST.maxPuffs;
    this.head = 0;
    this.dirty = false;
    this.uniforms = {
      uTime: { value: 0 },
      uDrag: { value: LANDING_DUST.drag },
      uRise: { value: LANDING_DUST.rise },
    };
    this.spawnPosition = DustPuffs.attribute(count, 3);
    this.velocity = DustPuffs.attribute(count, 3);
    this.timing = DustPuffs.attribute(count, 4);
    this.shape = DustPuffs.attribute(count, 4);
    this.color = DustPuffs.attribute(count, 3);
    for (let i = 0; i < count; i++)
      this.timing.array[i * 4] = DustPuffs.DEAD_BIRTH;
    this.geometry = this.createGeometry(count);
    this.material = this.createMaterial(bands);
    this.mesh = new THREE.Mesh(this.geometry, this.material);
    this.mesh.name = 'DustPuffs';
    this.mesh.frustumCulled = false;
    this.mesh.receiveShadow = true;
  }

  public emit(spawn: PuffSpawn): void {
    const i = this.head;
    this.head = (i + 1) % LANDING_DUST.maxPuffs;
    this.spawnPosition.array.set([spawn.x, spawn.y, spawn.z], i * 3);
    this.velocity.array.set(
      [spawn.velocityX, spawn.velocityY, spawn.velocityZ],
      i * 3,
    );
    this.timing.array.set(
      [
        this.uniforms.uTime.value,
        spawn.life,
        spawn.size,
        Math.random() * DustPuffs.SEED_RANGE,
      ],
      i * 4,
    );
    this.shape.array.set(
      [spawn.kind, spawn.startScale, spawn.stretch, spawn.spin],
      i * 4,
    );
    const jitter =
      1 - DustPuffs.VALUE_JITTER / 2 + Math.random() * DustPuffs.VALUE_JITTER;
    this.color.array.set(
      [spawn.color.r * jitter, spawn.color.g * jitter, spawn.color.b * jitter],
      i * 3,
    );
    this.dirty = true;
  }

  public update(elapsed: number): void {
    this.uniforms.uTime.value = elapsed;
    if (!this.dirty) return;
    for (const attribute of [
      this.spawnPosition,
      this.velocity,
      this.timing,
      this.shape,
      this.color,
    ])
      attribute.needsUpdate = true;
    this.dirty = false;
  }

  public destroy(): void {
    this.geometry.dispose();
    this.material.dispose();
    this.mesh.removeFromParent();
  }

  private createGeometry(count: number): THREE.InstancedBufferGeometry {
    const base = new THREE.PlaneGeometry(1, 1);
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.index = base.index;
    for (const name of ['position', 'normal', 'uv'])
      geometry.setAttribute(name, base.getAttribute(name));
    geometry.setAttribute('aSpawn', this.spawnPosition);
    geometry.setAttribute('aVel', this.velocity);
    geometry.setAttribute('aTiming', this.timing);
    geometry.setAttribute('aShape', this.shape);
    geometry.setAttribute('aColor', this.color);
    geometry.instanceCount = count;
    return geometry;
  }

  private createMaterial(
    bands: Record<string, THREE.IUniform<number>>,
  ): THREE.MeshLambertMaterial {
    const material = new THREE.MeshLambertMaterial({ color: 0xffffff });
    material.onBeforeCompile = (shader): void => {
      Object.assign(shader.uniforms, this.uniforms, bands);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>\n${puffVertexPars}`)
        .replace(
          '#include <beginnormal_vertex>',
          'vec3 objectNormal = vec3(0.0, 1.0, 0.0);',
        )
        .replace('#include <begin_vertex>', puffVertex);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\n${puffFragmentPars}`)
        .replace('#include <color_fragment>', puffColor);
    };
    material.customProgramCacheKey = (): string => 'dustPuffs';
    return material;
  }

  private static attribute(
    count: number,
    size: number,
  ): THREE.InstancedBufferAttribute {
    const attribute = new THREE.InstancedBufferAttribute(
      new Float32Array(count * size),
      size,
    );
    attribute.setUsage(THREE.DynamicDrawUsage);
    return attribute;
  }
}
