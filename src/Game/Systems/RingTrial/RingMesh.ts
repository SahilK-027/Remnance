import * as THREE from 'three';
import { RING_TRIAL } from '../../../Config/ringTrial';
import glowEmissive from '../../../Shaders/Patches/RingGlow/emissive.glsl';
import glowFragmentPars from '../../../Shaders/Patches/RingGlow/fragmentPars.glsl';
import glowVertex from '../../../Shaders/Patches/RingGlow/vertex.glsl';
import glowVertexPars from '../../../Shaders/Patches/RingGlow/vertexPars.glsl';
import { withGlow } from '../../Utils/glowGeometry';
import { dynamicAttribute } from '../../Utils/instancedAttribute';
import type TrialRing from './TrialRing';

export default class RingMesh {
  private readonly geometry: THREE.BufferGeometry;
  private readonly material: THREE.MeshStandardMaterial;
  private readonly glow: THREE.InstancedBufferAttribute;
  private readonly matrix: THREE.Matrix4;

  public readonly mesh: THREE.InstancedMesh;

  public constructor(
    source: THREE.Mesh,
    count: number,
    parent: THREE.Object3D,
  ) {
    this.glow = dynamicAttribute(count, 1);
    this.geometry = withGlow(source.geometry, this.glow);
    this.material = RingMesh.createMaterial(source);
    this.matrix = new THREE.Matrix4();
    this.mesh = new THREE.InstancedMesh(this.geometry, this.material, count);
    this.setMesh(parent);
  }

  public update(rings: readonly TrialRing[]): void {
    const { mesh, glow, matrix } = this;
    const values = glow.array as Float32Array;
    for (const [index, ring] of rings.entries()) {
      mesh.setMatrixAt(index, ring.compose(matrix));
      values[index] = ring.glow;
    }
    mesh.instanceMatrix.needsUpdate = true;
    glow.needsUpdate = true;
  }

  public destroy(): void {
    this.geometry.dispose();
    this.material.dispose();
    this.mesh.dispose();
    this.mesh.removeFromParent();
  }

  private setMesh(parent: THREE.Object3D): void {
    this.mesh.name = 'trialRings';
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    parent.add(this.mesh);
  }

  private static createMaterial(
    source: THREE.Mesh,
  ): THREE.MeshStandardMaterial {
    const material = (source.material as THREE.MeshStandardMaterial).clone();
    material.emissive.set(RING_TRIAL.glowColor);
    material.emissiveIntensity = 1;
    material.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>\n${glowVertexPars}`)
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>\n${glowVertex}`,
        );
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\n${glowFragmentPars}`)
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>\n${glowEmissive}`,
        );
    };
    material.customProgramCacheKey = () => 'ringGlow';
    return material;
  }
}
