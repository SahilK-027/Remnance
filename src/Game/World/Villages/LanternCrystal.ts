import * as THREE from 'three';
import { VILLAGES } from '../../../Config/villages';
import driftVertex from '../../../Shaders/Patches/CrystalDrift/vertex.glsl';
import driftVertexPars from '../../../Shaders/Patches/CrystalDrift/vertexPars.glsl';
import glowEmissive from '../../../Shaders/Patches/StoneGlow/emissive.glsl';
import glowFragmentPars from '../../../Shaders/Patches/StoneGlow/fragmentPars.glsl';
import glowVertex from '../../../Shaders/Patches/StoneGlow/vertex.glsl';
import glowVertexPars from '../../../Shaders/Patches/StoneGlow/vertexPars.glsl';
import { extendShader, insertSurface } from '../../Utils/shaderPatch';
import { crystalDrift, crystalHalo } from './crystalGeometry';

export default class LanternCrystal {
  private static readonly EMISSIVE = '#include <emissivemap_fragment>';

  private readonly drift: THREE.Mesh<
    THREE.BufferGeometry,
    THREE.MeshBasicMaterial
  >;
  private readonly halo: THREE.Mesh<
    THREE.BufferGeometry,
    THREE.MeshBasicMaterial
  >;
  private readonly time: THREE.IUniform<number>;
  private readonly glow: {
    readonly uGlowSource: THREE.IUniform<THREE.Vector4>;
    readonly uGlowColor: THREE.IUniform<THREE.Color>;
    readonly uGlowStrength: THREE.IUniform<number>;
  };

  public constructor(gem: THREE.Object3D) {
    const { stone } = VILLAGES.crystal;
    const place = gem.getWorldPosition(new THREE.Vector3());
    this.time = { value: 0 };
    this.glow = {
      uGlowSource: {
        value: new THREE.Vector4(place.x, place.y, place.z, stone.reach),
      },
      uGlowColor: { value: new THREE.Color(...stone.color) },
      uGlowStrength: { value: 0 },
    };
    this.drift = new THREE.Mesh(crystalDrift(), this.createDriftMaterial());
    this.drift.name = 'crystalDrift';
    this.drift.renderOrder = 1;
    this.halo = new THREE.Mesh(
      crystalHalo(),
      LanternCrystal.createLightMaterial(),
    );
    this.halo.name = 'crystalHalo';
    this.halo.visible = false;
    gem.add(this.drift, this.halo);
  }

  public light(material: THREE.Material): void {
    extendShader(material, 'stoneGlow', (shader) => {
      Object.assign(shader.uniforms, this.glow);
      insertSurface(shader, {
        vertexPars: glowVertexPars,
        vertex: glowVertex,
        fragmentPars: glowFragmentPars,
        fragment: '',
      });
      shader.fragmentShader = shader.fragmentShader.replace(
        LanternCrystal.EMISSIVE,
        `${LanternCrystal.EMISSIVE}\n${glowEmissive}`,
      );
    });
  }

  public update(
    camera: THREE.Camera,
    delta: number,
    night: number,
    isNear: boolean,
  ): void {
    const { halo, stone } = VILLAGES.crystal;
    this.time.value += delta;
    const breath =
      1 - halo.breath * (0.5 + 0.5 * Math.sin(this.time.value * halo.rate));
    this.drift.visible = isNear;
    this.glow.uGlowStrength.value = night * breath * stone.strength;
    this.halo.visible = night > 0;
    this.halo.material.opacity = night * breath * halo.opacity;
    camera.getWorldQuaternion(this.halo.quaternion);
  }

  public destroy(): void {
    for (const mesh of [this.drift, this.halo]) {
      mesh.geometry.dispose();
      mesh.material.dispose();
      mesh.removeFromParent();
    }
  }

  private createDriftMaterial(): THREE.MeshBasicMaterial {
    const material = LanternCrystal.createLightMaterial();
    extendShader(material, 'crystalDrift', (shader) => {
      shader.uniforms.uDriftTime = this.time;
      insertSurface(shader, {
        vertexPars: driftVertexPars,
        vertex: driftVertex,
        fragmentPars: '',
        fragment: '',
      });
    });
    return material;
  }

  private static createLightMaterial(): THREE.MeshBasicMaterial {
    return new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
  }
}
