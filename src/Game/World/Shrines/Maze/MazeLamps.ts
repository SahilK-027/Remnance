import * as THREE from 'three';
import { MAZE } from '../../../../Config/maze';
import lampGlowFragment from '../../../../Shaders/Shrine/lampGlow.frag';
import lampHaloVertex from '../../../../Shaders/Shrine/lampHalo.vert';
import lampPoolVertex from '../../../../Shaders/Shrine/lampPool.vert';

export default class MazeLamps {
  private static readonly PHASE_STEP = 2.4; // rad between neighbouring lanterns' flicker, so none beat in step

  private readonly time: THREE.IUniform<number>; // s the lanterns have burned
  private readonly quad: THREE.PlaneGeometry;
  private readonly coreMaterial: THREE.MeshBasicMaterial;
  private readonly materials: THREE.ShaderMaterial[];
  private readonly cores: THREE.InstancedMesh; // the flame inside each cage
  private readonly halos: THREE.InstancedMesh; // camera-facing glow round each flame
  private readonly pools: THREE.InstancedMesh; // light spilled on the floor round each foot

  public constructor(parent: THREE.Object3D, core: THREE.BufferGeometry) {
    const { lamps, lamp } = MAZE;
    this.time = { value: 0 };
    this.materials = [];
    this.quad = new THREE.PlaneGeometry(1, 1);
    const phases = new Float32Array(lamps);
    for (let i = 0; i < lamps; i++) phases[i] = i * MazeLamps.PHASE_STEP;
    this.quad.setAttribute(
      'aPhase',
      new THREE.InstancedBufferAttribute(phases, 1),
    );
    this.coreMaterial = new THREE.MeshBasicMaterial({
      color: new THREE.Color(...lamp.color),
      toneMapped: false,
    });
    this.cores = new THREE.InstancedMesh(core, this.coreMaterial, lamps);
    this.halos = this.glow(
      lampHaloVertex,
      lamp.halo,
      lamp.flame,
      lamp.haloOpacity,
    );
    this.pools = this.glow(
      lampPoolVertex,
      lamp.pool,
      MAZE.pool.lift,
      lamp.poolOpacity,
    );
    for (const mesh of [this.cores, this.halos, this.pools]) {
      mesh.count = 0;
      mesh.frustumCulled = false;
      parent.add(mesh);
    }
  }

  public setFeet(feet: readonly THREE.Matrix4[]): void {
    for (const mesh of [this.cores, this.halos, this.pools]) {
      for (const [index, foot] of feet.entries()) mesh.setMatrixAt(index, foot);
      mesh.count = feet.length;
      mesh.instanceMatrix.needsUpdate = true;
    }
  }

  public update(delta: number): void {
    this.time.value += delta;
  }

  public destroy(): void {
    for (const mesh of [this.cores, this.halos, this.pools]) {
      mesh.removeFromParent();
      mesh.dispose();
    }
    this.quad.dispose();
    this.coreMaterial.dispose();
    for (const material of this.materials) material.dispose();
  }

  private glow(
    vertexShader: string,
    size: number,
    height: number,
    opacity: number,
  ): THREE.InstancedMesh {
    const material = new THREE.ShaderMaterial({
      uniforms: {
        uTime: this.time,
        uSize: { value: size },
        uHeight: { value: height },
        uColor: { value: new THREE.Color(...MAZE.lamp.color) },
        uOpacity: { value: opacity },
      },
      vertexShader,
      fragmentShader: lampGlowFragment,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.materials.push(material);
    return new THREE.InstancedMesh(this.quad, material, MAZE.lamps);
  }
}
