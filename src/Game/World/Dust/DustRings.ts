import * as THREE from 'three';
import { LANDING_DUST } from '../../../Config/landingDust';
import decalVertex from '../../../Shaders/Patches/LandingDust/decalVertex.glsl';
import decalVertexPars from '../../../Shaders/Patches/LandingDust/decalVertexPars.glsl';
import ringColor from '../../../Shaders/Patches/LandingDust/ringColor.glsl';
import ringFragmentPars from '../../../Shaders/Patches/LandingDust/ringFragmentPars.glsl';
import type { DustDecal } from '../../../Types/dust';
import type HeightField from '../Terrain/HeightField';
import { advanceDecals, destroyDecals, startDecal } from './decalPool';

interface Ring extends DustDecal {
  readonly flat: Float32Array; // flat XZ grid, re-draped from on every spawn
  readonly seed: THREE.IUniform<number>;
  readonly dustColor: THREE.IUniform<THREE.Color>;
}

export default class DustRings {
  private static readonly OUTLINE_PAD = 1.12; // quad over diameter, the lopsided outline peaks near the quad edge

  private readonly heightField: HeightField;
  private readonly rings: Ring[];
  private head: number;

  public constructor(
    root: THREE.Object3D,
    heightField: HeightField,
    bands: Record<string, THREE.IUniform<number>>,
  ) {
    this.heightField = heightField;
    this.head = 0;
    this.rings = [];
    for (let i = 0; i < LANDING_DUST.ringPool; i++) {
      const ring = this.createRing(bands);
      root.add(ring.mesh);
      this.rings.push(ring);
    }
  }

  public spawn(
    position: THREE.Vector3,
    diameter: number,
    duration: number,
    color: THREE.Color,
    drape: boolean,
  ): void {
    const ring = this.rings[this.head];
    if (!ring) return;
    this.head = (this.head + 1) % this.rings.length;
    const { geometry } = ring.mesh;
    const vertices = geometry.getAttribute('position');
    const ground = drape
      ? this.heightField.getHeight(position.x, position.z)
      : 0;
    const span = diameter * DustRings.OUTLINE_PAD;
    for (let i = 0; i < vertices.count; i++) {
      const localX = (ring.flat[i * 3] ?? 0) * span;
      const localZ = (ring.flat[i * 3 + 2] ?? 0) * span;
      const height = drape
        ? this.heightField.getHeight(position.x + localX, position.z + localZ) -
          ground
        : 0;
      vertices.setXYZ(i, localX, height, localZ);
    }
    vertices.needsUpdate = true;
    geometry.computeVertexNormals();
    ring.mesh.position.set(
      position.x,
      position.y + LANDING_DUST.ringLift,
      position.z,
    );
    ring.seed.value = Math.random();
    ring.dustColor.value.copy(color);
    startDecal(ring, duration);
  }

  public update(delta: number): void {
    advanceDecals(this.rings, delta);
  }

  public destroy(): void {
    destroyDecals(this.rings);
  }

  private createRing(bands: Record<string, THREE.IUniform<number>>): Ring {
    const segments = LANDING_DUST.ringSegments;
    const geometry = new THREE.PlaneGeometry(1, 1, segments, segments);
    geometry.rotateX(-Math.PI / 2);
    const flat = Float32Array.from(geometry.getAttribute('position').array);
    const progress = { value: 1 };
    const seed = { value: 0 };
    const dustColor = { value: new THREE.Color() };
    const material = new THREE.MeshLambertMaterial({
      color: 0xffffff,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
    });
    material.onBeforeCompile = (shader): void => {
      Object.assign(shader.uniforms, bands, {
        uProgress: progress,
        uSeed: seed,
        uDustColor: dustColor,
      });
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>\n${decalVertexPars}`)
        .replace('#include <begin_vertex>', decalVertex);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\n${ringFragmentPars}`)
        .replace('#include <color_fragment>', ringColor);
    };
    material.customProgramCacheKey = (): string => 'dustRing';
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = 'DustRing';
    mesh.visible = false;
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    return {
      mesh,
      material,
      progress,
      seed,
      dustColor,
      flat,
      time: 0,
      duration: 1,
    };
  }
}
