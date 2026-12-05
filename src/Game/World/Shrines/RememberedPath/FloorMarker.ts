import * as THREE from 'three';
import { REMEMBERED_PATH } from '../../../../Config/rememberedPath';
import { SHRINE_RENDER_ORDER } from '../../../../Config/shrines';
import fragmentShader from '../../../../Shaders/Shrine/floorMarker.frag';
import vertexShader from '../../../../Shaders/Shrine/gridPlane.vert';

export default class FloorMarker {
  private readonly material: THREE.ShaderMaterial;
  private readonly geometry: THREE.PlaneGeometry;
  private readonly mesh: THREE.Mesh;
  private readonly time: THREE.IUniform<number>;
  private readonly opacityUniform: THREE.IUniform<number>;
  private opacity: number;
  private target: number;

  public constructor(parent: THREE.Object3D, radius: number, color: number) {
    this.opacity = 0;
    this.target = 0;
    this.time = { value: 0 };
    this.opacityUniform = { value: 0 };
    this.material = new THREE.ShaderMaterial({
      uniforms: {
        uTime: this.time,
        uOpacity: this.opacityUniform,
        uColor: { value: new THREE.Color(color) },
      },
      vertexShader,
      fragmentShader,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.geometry = new THREE.PlaneGeometry(radius * 2, radius * 2);
    this.geometry.rotateX(-Math.PI / 2);
    this.mesh = new THREE.Mesh(this.geometry, this.material);
    this.mesh.visible = false;
    this.mesh.renderOrder = SHRINE_RENDER_ORDER.floorMarker;
    parent.add(this.mesh);
  }

  public setColor(color: number): void {
    (this.material.uniforms.uColor?.value as THREE.Color).set(color);
  }

  public setTarget(opacity: number): void {
    this.target = opacity;
  }

  public kick(opacity: number): void {
    this.opacity = Math.max(this.opacity, opacity);
  }

  public moveTo(position: THREE.Vector3, lift: number): void {
    this.mesh.position.set(position.x, position.y + lift, position.z);
  }

  public update(delta: number): void {
    this.time.value += delta;
    this.opacity +=
      (this.target - this.opacity) *
      Math.min(1, delta * REMEMBERED_PATH.markers.ease);
    if (Math.abs(this.target - this.opacity) < 0.003)
      this.opacity = this.target;
    this.opacityUniform.value = this.opacity;
    this.mesh.visible = this.opacity > 0.004;
  }

  public destroy(): void {
    this.mesh.removeFromParent();
    this.geometry.dispose();
    this.material.dispose();
  }
}
