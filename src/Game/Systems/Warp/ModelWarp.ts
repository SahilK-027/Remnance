import * as THREE from 'three';
import { WOLVES } from '../../../Config/wolves';
import cut from '../../../Shaders/Patches/WolfLook/cut.glsl';
import fragmentPars from '../../../Shaders/Patches/WolfLook/fragmentPars.glsl';
import glow from '../../../Shaders/Patches/WolfLook/glow.glsl';
import vertex from '../../../Shaders/Patches/WolfLook/vertex.glsl';
import vertexPars from '../../../Shaders/Patches/WolfLook/vertexPars.glsl';
import type {
  ModelWarpSetup,
  WarpLook,
  WarpUniforms,
} from '../../../Types/warp';
import { extendShader, type ShaderSource } from '../../Utils/shaderPatch';
import WarpEffect from './WarpEffect';

export default class ModelWarp implements WarpLook {
  private readonly effect: WarpEffect;
  private readonly group: THREE.Object3D;
  private readonly meshes: THREE.Mesh[];

  public readonly uniforms: WarpUniforms & {
    readonly uEdge: THREE.IUniform<THREE.Color>;
  };
  public readonly height: number;
  public readonly length: number;

  public constructor(setup: ModelWarpSetup) {
    this.group = setup.group;
    this.length = setup.length;
    setup.group.updateMatrixWorld(true);
    this.height = new THREE.Box3().setFromObject(setup.model).max.y;
    this.meshes = [];
    this.uniforms = {
      uCutOn: { value: 0 },
      uCutY: { value: 0 },
      uCutDirection: { value: -1 },
      uFlash: { value: 0 },
      uEdge: { value: new THREE.Color(WOLVES.edgeColor) },
    };
    this.setMeshes(setup.model);
    this.effect = new WarpEffect(setup.scene, setup.camera, setup.pixelHeight);
  }

  public get isActive(): boolean {
    return this.effect.isActive;
  }

  public get isGone(): boolean {
    const { phase } = this.effect;
    return phase === 'glow' || phase === 'out' || phase === 'trail';
  }

  public get target(): Readonly<THREE.Vector3> {
    return this.effect.target;
  }

  public setShadows(on: boolean): void {
    for (const mesh of this.meshes) mesh.castShadow = on;
  }

  public begin({ x, y, z }: THREE.Vector3, isSeen: boolean): boolean {
    return this.effect.begin(this, this.group.position, x, z, y, isSeen);
  }

  public arrive(): void {
    this.effect.arrive(this, this.group.position);
  }

  public stop(): void {
    this.effect.end(this);
    this.effect.clear();
  }

  public update(delta: number): boolean {
    const { effect, group } = this;
    const isDue = effect.isActive && effect.update(delta, this, group.position);
    effect.updateSparks(delta, this, group.position, group.rotation.y);
    return isDue;
  }

  public destroy(): void {
    this.effect.destroy();
  }

  private setMeshes(model: THREE.Object3D): void {
    model.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      const mesh = child as THREE.Mesh;
      this.meshes.push(mesh);
      for (const material of [mesh.material].flat())
        extendShader(material, 'model-warp', this.patch);
    });
  }

  private readonly patch = (shader: ShaderSource): void => {
    Object.assign(shader.uniforms, this.uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${vertexPars}`)
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>\n${vertex}`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${fragmentPars}`)
      .replace(
        '#include <clipping_planes_fragment>',
        `#include <clipping_planes_fragment>\n${cut}`,
      )
      .replace(
        '#include <opaque_fragment>',
        `#include <opaque_fragment>\n${glow}`,
      );
  };
}
