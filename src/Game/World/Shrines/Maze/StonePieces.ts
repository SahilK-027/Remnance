import * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { MAZE } from '../../../../Config/maze';
import mazeRiseEmissive from '../../../../Shaders/Patches/MazeRise/emissive.glsl';
import mazeRiseFragmentPars from '../../../../Shaders/Patches/MazeRise/fragmentPars.glsl';
import mazeRiseVertex from '../../../../Shaders/Patches/MazeRise/vertex.glsl';
import mazeRiseVertexPars from '../../../../Shaders/Patches/MazeRise/vertexPars.glsl';
import type { MazeUniforms } from '../../../../Types/maze';
import type { ShrineTrialHost } from '../../../../Types/shrines';
import { extendShader } from '../../../Utils/shaderPatch';
import { MAZE_DEFINES } from './mazeMaterial';

interface StonePiecesSetup {
  readonly host: ShrineTrialHost;
  readonly parent: THREE.Object3D;
  readonly pieces: GLTF;
  readonly lightmap: THREE.Texture;
  readonly uniforms: MazeUniforms;
}

interface StoneKind {
  readonly node: string; // in the pieces model
  readonly count: number;
  readonly drop?: number; // how far it goes down for good once solved, all the way when left out
  readonly shape?: (source: THREE.BufferGeometry) => THREE.BufferGeometry;
}

export default class StonePieces {
  private static readonly NEAR = 'aNear';
  private static readonly TOP = 'aTop';
  private static readonly patched = new WeakSet<THREE.Material>(); // stones share the hall's materials, each is patched once

  private readonly meshes: THREE.InstancedMesh[];
  private readonly nears: THREE.InstancedBufferAttribute;
  private count: number;

  public constructor(setup: StonePiecesSetup, kind: StoneKind) {
    const { host, parent, pieces, lightmap, uniforms } = setup;
    const { node, count, shape } = kind;
    this.nears = new THREE.InstancedBufferAttribute(new Float32Array(count), 1);
    const drops = new Float32Array(count).fill(kind.drop ?? MAZE.motion.depth);
    const tops = new THREE.InstancedBufferAttribute(drops, 1);
    this.count = 0;
    this.meshes = StonePieces.sourcesOf(pieces, node).map((source) => {
      const material = host.bakedMaterial(source, lightmap, MAZE.lightmapScale);
      StonePieces.patch(material, uniforms);
      const geometry = shape ? shape(source.geometry) : source.geometry.clone();
      geometry.setAttribute(StonePieces.NEAR, this.nears);
      geometry.setAttribute(StonePieces.TOP, tops);
      const mesh = new THREE.InstancedMesh(geometry, material, count);
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      mesh.count = 0;
      parent.add(mesh);
      return mesh;
    });
  }

  public static sourcesOf(pieces: GLTF, name: string): THREE.Mesh[] {
    const node = pieces.scene.getObjectByName(name);
    const sources: THREE.Mesh[] = [];
    node?.traverse((child) => {
      if (child instanceof THREE.Mesh) sources.push(child as THREE.Mesh);
    });
    if (sources.length === 0)
      throw new Error(`The maze pieces need a "${name}" node`);
    return sources;
  }

  public clear(): void {
    this.count = 0;
  }

  public add(matrix: THREE.Matrix4, near: number): void {
    for (const mesh of this.meshes) mesh.setMatrixAt(this.count, matrix);
    this.nears.setX(this.count, near);
    this.count++;
  }

  public commit(): void {
    this.nears.needsUpdate = true;
    for (const mesh of this.meshes) {
      mesh.count = this.count;
      mesh.instanceMatrix.needsUpdate = true;
    }
  }

  public destroy(): void {
    for (const mesh of this.meshes) {
      mesh.removeFromParent();
      mesh.geometry.dispose();
      mesh.dispose();
    }
  }

  private static patch(material: THREE.Material, uniforms: MazeUniforms): void {
    if (StonePieces.patched.has(material)) return;
    StonePieces.patched.add(material);
    material.defines = { ...material.defines, ...MAZE_DEFINES };
    extendShader(material, 'mazeRise', (shader) => {
      Object.assign(shader.uniforms, {
        uSinkClock: uniforms.uSinkClock,
        uRiseClock: uniforms.uRiseClock,
        uMode: uniforms.uMode,
        uFinish: uniforms.uFinish,
        uSeam: uniforms.uColor,
        uSeamHot: uniforms.uHot,
        uSeamTime: uniforms.uTime,
      });
      shader.vertexShader = shader.vertexShader
        .replace('void main() {', `${mazeRiseVertexPars}\nvoid main() {`)
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>\n${mazeRiseVertex}`,
        );
      shader.fragmentShader = shader.fragmentShader
        .replace('void main() {', `${mazeRiseFragmentPars}\nvoid main() {`)
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>\n${mazeRiseEmissive}`,
        );
    });
  }
}
