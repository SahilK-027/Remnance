import * as THREE from 'three';
import { YUTA_CAMP } from '../../../Config/yuta';
import fragmentPars from '../../../Shaders/Patches/ChimneySmoke/fragmentPars.glsl';
import mapFragment from '../../../Shaders/Patches/ChimneySmoke/map.glsl';
import { extendShader } from '../../Utils/shaderPatch';
import type Wind from '../Wind/Wind';

export default class ChimneySmoke {
  private readonly uniforms: {
    readonly uSmokeTime: THREE.IUniform<number>;
    readonly uSmokeLean: THREE.IUniform<number>;
    readonly uSmokeStrength: THREE.IUniform<number>;
    readonly uSmokeAspect: THREE.IUniform<number>;
    readonly uSmokeShade: THREE.IUniform<THREE.Color>;
  };

  public readonly mesh: THREE.Mesh<
    THREE.PlaneGeometry,
    THREE.MeshLambertMaterial
  >;

  public constructor(noise: THREE.Texture) {
    const { size, color, shade, strength } = YUTA_CAMP.smoke;
    this.uniforms = {
      uSmokeTime: { value: 0 },
      uSmokeLean: { value: 0 },
      uSmokeStrength: { value: strength },
      uSmokeAspect: { value: size[0] / size[1] },
      uSmokeShade: { value: new THREE.Color(shade) },
    };
    const geometry = new THREE.PlaneGeometry(...size);
    geometry.translate(0, size[1] / 2, 0);
    const normal = geometry.getAttribute('normal');
    for (let i = 0; i < normal.count; i++) normal.setXYZ(i, 0, 1, 0);
    const material = new THREE.MeshLambertMaterial({
      map: noise,
      color,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.mesh = new THREE.Mesh(geometry, material);
    this.mesh.name = 'ChimneySmoke';
    this.setShader();
  }

  public update(delta: number, camera: THREE.Camera, wind: Wind): void {
    const { lean, maxLean } = YUTA_CAMP.smoke;
    const eye = camera.matrixWorld.elements;
    const { x, z } = this.mesh.position;
    const yaw = Math.atan2(eye[12] - x, eye[14] - z);
    this.mesh.rotation.y = yaw;
    const across =
      wind.direction.x * Math.cos(yaw) - wind.direction.y * Math.sin(yaw);
    this.uniforms.uSmokeLean.value = THREE.MathUtils.clamp(
      across * wind.speed * lean,
      -maxLean,
      maxLean,
    );
    this.uniforms.uSmokeTime.value += delta;
  }

  public destroy(): void {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }

  private setShader(): void {
    extendShader(this.mesh.material, 'chimneySmoke', (shader) => {
      Object.assign(shader.uniforms, this.uniforms);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\n${fragmentPars}`)
        .replace('#include <map_fragment>', mapFragment);
    });
  }
}
