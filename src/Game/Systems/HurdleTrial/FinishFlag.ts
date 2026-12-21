import * as THREE from 'three';
import { HURDLE_TRIAL } from '../../../Config/hurdleTrial';
import mirrorMap from '../../../Shaders/Patches/FlagWave/mirrorMap.glsl';
import mirrorPars from '../../../Shaders/Patches/FlagWave/mirrorPars.glsl';
import mirrorVertex from '../../../Shaders/Patches/FlagWave/mirrorVertex.glsl';
import waveVertex from '../../../Shaders/Patches/FlagWave/vertex.glsl';
import waveVertexPars from '../../../Shaders/Patches/FlagWave/vertexPars.glsl';
import { convert, type LitMaterial } from '../../Utils/shading';
import FlagCloth from './FlagCloth';

export default class FinishFlag {
  private readonly pole: THREE.Mesh;
  private readonly cloth: THREE.Mesh;
  private readonly poleMaterial: LitMaterial;
  private readonly clothMaterial: LitMaterial;
  private readonly art: FlagCloth;
  private readonly time: THREE.IUniform<number>;

  public constructor(
    pole: THREE.Mesh,
    cloth: THREE.Mesh,
    matrix: THREE.Matrix4,
    parent: THREE.Object3D,
  ) {
    this.time = { value: 0 };
    const source = (cloth.material as LitMaterial).map;
    if (!source) throw new Error('The finish flag has no texture');
    this.art = new FlagCloth(source);
    this.clothMaterial = this.createClothMaterial(cloth);
    this.poleMaterial = convert(pole.material as LitMaterial, 'lambert');
    this.pole = new THREE.Mesh(pole.geometry, this.poleMaterial);
    this.cloth = new THREE.Mesh(cloth.geometry, this.clothMaterial);
    this.setMeshes(matrix, parent);
  }

  public show(best: number | null): void {
    this.art.show(best);
  }

  public update(time: number): void {
    this.time.value = time;
  }

  public destroy(): void {
    this.art.destroy();
    this.poleMaterial.dispose();
    this.clothMaterial.dispose();
    this.pole.removeFromParent();
    this.cloth.removeFromParent();
  }

  private setMeshes(matrix: THREE.Matrix4, parent: THREE.Object3D): void {
    this.pole.name = 'finishPole';
    this.cloth.name = 'finishFlag';
    for (const mesh of [this.pole, this.cloth]) {
      mesh.applyMatrix4(matrix);
      mesh.castShadow = true;
      parent.add(mesh);
    }
    this.pole.receiveShadow = true;
  }

  private createClothMaterial(cloth: THREE.Mesh): LitMaterial {
    const material = convert(cloth.material as LitMaterial, 'lambert');
    const { size, rate, folds } = HURDLE_TRIAL.wave;
    material.map = this.art.texture;
    material.side = THREE.DoubleSide;
    material.onBeforeCompile = (shader) => {
      shader.uniforms.uPlate = this.art.plate;
      shader.uniforms.uWaveTime = this.time;
      shader.uniforms.uWave = { value: new THREE.Vector3(size, rate, folds) };
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>\n${waveVertexPars}\n${mirrorPars}`,
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>\n${waveVertex}\n${mirrorVertex}`,
        );
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\n${mirrorPars}`)
        .replace('#include <map_fragment>', mirrorMap);
    };
    material.customProgramCacheKey = () => 'flagWave';
    return material;
  }
}
