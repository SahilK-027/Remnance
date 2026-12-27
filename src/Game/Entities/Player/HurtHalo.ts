import * as THREE from 'three';
import { PLAYER } from '../../../Config/player';
import fragmentShader from '../../../Shaders/Player/hurtHalo.frag';
import vertexShader from '../../../Shaders/Player/hurtHalo.vert';

export default class HurtHalo {
  private static readonly RENDER_ORDER = 6;
  private static readonly HIDDEN = 0.004;

  private readonly strength: THREE.IUniform<number>;
  private readonly material: THREE.ShaderMaterial;
  private readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;

  public constructor(scene: THREE.Scene) {
    const { size, color } = PLAYER.health.halo;
    this.strength = { value: 0 };
    this.material = new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color(color) },
        uSize: { value: new THREE.Vector2(...size) },
        uStrength: this.strength,
      },
      vertexShader,
      fragmentShader,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthTest: false,
      depthWrite: false,
      fog: false,
    });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(), this.material);
    this.mesh.renderOrder = HurtHalo.RENDER_ORDER;
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    scene.add(this.mesh);
  }

  public update(feet: THREE.Vector3, flash: number): void {
    const { lift, strength } = PLAYER.health.halo;
    this.mesh.visible = flash > HurtHalo.HIDDEN;
    this.mesh.position.set(feet.x, feet.y + lift, feet.z);
    this.strength.value = flash * strength;
  }

  public destroy(): void {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.material.dispose();
  }
}
