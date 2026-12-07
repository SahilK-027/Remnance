import * as THREE from 'three';
import { LANDING_DUST } from '../../../Config/landingDust';
import crownColor from '../../../Shaders/Patches/LandingDust/crownColor.glsl';
import crownFragmentPars from '../../../Shaders/Patches/LandingDust/crownFragmentPars.glsl';
import crownNormal from '../../../Shaders/Patches/LandingDust/crownNormal.glsl';
import crownVertex from '../../../Shaders/Patches/LandingDust/crownVertex.glsl';
import crownVertexPars from '../../../Shaders/Patches/LandingDust/crownVertexPars.glsl';
import type { DustDecal } from '../../../Types/dust';
import type HeightField from '../Terrain/HeightField';
import { advanceDecals, destroyDecals, startDecal } from './decalPool';

interface Crown extends DustDecal {
  readonly ground: THREE.BufferAttribute;
  readonly uniforms: {
    readonly uSeed: THREE.IUniform<number>;
    readonly uR0: THREE.IUniform<number>;
    readonly uR1: THREE.IUniform<number>;
    readonly uH: THREE.IUniform<number>;
    readonly uLumps: THREE.IUniform<number>;
    readonly uDustColor: THREE.IUniform<THREE.Color>;
  };
}

export default class DustCrowns {
  private static readonly DRAPE_REACH = 0.7; // share of the final radius each column is draped at
  private static readonly MIN_LUMPS = 8;

  private readonly heightField: HeightField;
  private readonly crowns: Crown[];
  private head: number;

  public constructor(
    root: THREE.Object3D,
    heightField: HeightField,
    bands: Record<string, THREE.IUniform<number>>,
  ) {
    this.heightField = heightField;
    this.head = 0;
    this.crowns = [];
    for (let i = 0; i < LANDING_DUST.crownPool; i++) {
      const crown = this.createCrown(bands);
      root.add(crown.mesh);
      this.crowns.push(crown);
    }
  }

  public spawn(
    position: THREE.Vector3,
    radius: number,
    height: number,
    duration: number,
    color: THREE.Color,
    drape: boolean,
  ): void {
    const crown = this.crowns[this.head];
    if (!crown) return;
    this.head = (this.head + 1) % this.crowns.length;
    const vertices = crown.mesh.geometry.getAttribute('position');
    const base = drape ? this.heightField.getHeight(position.x, position.z) : 0;
    const reach = radius * DustCrowns.DRAPE_REACH;
    for (let i = 0; i < crown.ground.count; i++) {
      crown.ground.setX(
        i,
        drape
          ? this.heightField.getHeight(
              position.x + vertices.getX(i) * reach,
              position.z + vertices.getZ(i) * reach,
            ) - base
          : 0,
      );
    }
    crown.ground.needsUpdate = true;
    crown.mesh.position.copy(position);
    const { uniforms } = crown;
    uniforms.uSeed.value = Math.random();
    uniforms.uR0.value = LANDING_DUST.crownStartRadius;
    uniforms.uR1.value = radius;
    uniforms.uH.value = height;
    uniforms.uLumps.value = Math.max(
      DustCrowns.MIN_LUMPS,
      Math.round(radius * LANDING_DUST.crownLumpsPerMeter),
    );
    uniforms.uDustColor.value.copy(color);
    startDecal(crown, duration);
  }

  public update(delta: number): void {
    advanceDecals(this.crowns, delta);
  }

  public destroy(): void {
    destroyDecals(this.crowns);
  }

  private createCrown(bands: Record<string, THREE.IUniform<number>>): Crown {
    const geometry = new THREE.CylinderGeometry(
      1,
      1,
      1,
      LANDING_DUST.crownSegments,
      1,
      true,
    );
    geometry.translate(0, 0.5, 0);
    const ground = new THREE.BufferAttribute(
      new Float32Array(geometry.getAttribute('position').count),
      1,
    );
    ground.setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('aGround', ground);
    const progress = { value: 1 };
    const uniforms = {
      uSeed: { value: 0 },
      uR0: { value: 0 },
      uR1: { value: 1 },
      uH: { value: 0 },
      uLumps: { value: DustCrowns.MIN_LUMPS },
      uDustColor: { value: new THREE.Color() },
    };
    const material = new THREE.MeshLambertMaterial({
      color: 0xffffff,
      side: THREE.DoubleSide,
    });
    material.onBeforeCompile = (shader): void => {
      Object.assign(shader.uniforms, bands, uniforms, { uProgress: progress });
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>\n${crownVertexPars}`)
        .replace(
          '#include <beginnormal_vertex>',
          'vec3 objectNormal = vec3(0.0, 1.0, 0.0);',
        )
        .replace('#include <begin_vertex>', crownVertex);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\n${crownFragmentPars}`)
        .replace('#include <normal_fragment_begin>', crownNormal)
        .replace('#include <color_fragment>', crownColor);
    };
    material.customProgramCacheKey = (): string => 'dustCrown';
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = 'DustCrown';
    mesh.visible = false;
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    return { mesh, material, progress, ground, uniforms, time: 0, duration: 1 };
  }
}
