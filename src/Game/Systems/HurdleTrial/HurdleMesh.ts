import * as THREE from 'three';
import { HURDLE_TRIAL } from '../../../Config/hurdleTrial';
import goldFragmentPars from '../../../Shaders/Patches/HurdleGold/fragmentPars.glsl';
import goldMap from '../../../Shaders/Patches/HurdleGold/map.glsl';
import glowEmissive from '../../../Shaders/Patches/RingGlow/emissive.glsl';
import glowFragmentPars from '../../../Shaders/Patches/RingGlow/fragmentPars.glsl';
import glowVertex from '../../../Shaders/Patches/RingGlow/vertex.glsl';
import glowVertexPars from '../../../Shaders/Patches/RingGlow/vertexPars.glsl';

import { convert, type LitMaterial } from '../../Utils/shading';

export default class HurdleMesh {
  private readonly geometry: THREE.BufferGeometry;
  private readonly material: LitMaterial;
  private readonly glow: THREE.InstancedBufferAttribute;
  private readonly mesh: THREE.InstancedMesh;

  public constructor(
    source: THREE.Mesh,
    matrices: readonly THREE.Matrix4[],
    parent: THREE.Object3D,
  ) {
    this.glow = new THREE.InstancedBufferAttribute(
      new Float32Array(matrices.length),
      1,
    );
    this.geometry = this.createGeometry(source.geometry);
    this.material = HurdleMesh.createMaterial(source);
    this.mesh = new THREE.InstancedMesh(
      this.geometry,
      this.material,
      matrices.length,
    );
    this.setMesh(matrices, parent);
  }

  public flash(index: number): void {
    this.setGlow(index, HURDLE_TRIAL.clear.flash);
  }

  public update(delta: number, isCleared: readonly boolean[]): void {
    const { hold, ease } = HURDLE_TRIAL.clear;
    const share = 1 - Math.exp(-ease * delta);
    for (const [index, cleared] of isCleared.entries()) {
      const value = this.glow.getX(index);
      const wanted = cleared ? hold : 0;
      if (value === wanted) continue;
      const next = value + (wanted - value) * share;
      this.setGlow(index, Math.abs(next - wanted) < 0.002 ? wanted : next);
    }
  }

  public destroy(): void {
    this.geometry.dispose();
    this.material.dispose();
    this.mesh.dispose();
    this.mesh.removeFromParent();
  }

  private setGlow(index: number, value: number): void {
    this.glow.setX(index, value);
    this.glow.needsUpdate = true;
  }

  private createGeometry(source: THREE.BufferGeometry): THREE.BufferGeometry {
    const geometry = new THREE.BufferGeometry();
    geometry.setIndex(source.getIndex());
    for (const [name, attribute] of Object.entries(source.attributes))
      geometry.setAttribute(name, attribute);
    this.glow.setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('aGlow', this.glow);
    return geometry;
  }

  private setMesh(
    matrices: readonly THREE.Matrix4[],
    parent: THREE.Object3D,
  ): void {
    for (const [index, matrix] of matrices.entries())
      this.mesh.setMatrixAt(index, matrix);
    this.mesh.name = 'trialHurdles';
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    this.mesh.computeBoundingSphere();
    parent.add(this.mesh);
  }

  private static createMaterial(source: THREE.Mesh): LitMaterial {
    const material = convert(source.material as LitMaterial, 'lambert');
    const { clear, clearColor, gilding } = HURDLE_TRIAL;
    material.emissive.set(clearColor);
    material.emissiveIntensity = 1;
    material.onBeforeCompile = (shader) => {
      shader.uniforms.uGold = { value: new THREE.Color(clearColor) };
      shader.uniforms.uGilding = {
        value: new THREE.Vector2(gilding, clear.hold),
      };
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>\n${glowVertexPars}`)
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>\n${glowVertex}`,
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>\n${glowFragmentPars}\n${goldFragmentPars}`,
        )
        .replace(
          '#include <map_fragment>',
          `#include <map_fragment>\n${goldMap}`,
        )
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>\n${glowEmissive}`,
        );
    };
    material.customProgramCacheKey = () => 'hurdleGlow';
    return material;
  }
}
