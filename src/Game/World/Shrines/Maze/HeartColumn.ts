import * as THREE from 'three';
import { MAZE } from '../../../../Config/maze';
import heartFragment from '../../../../Shaders/Shrine/heartColumn.frag';
import heartVertex from '../../../../Shaders/Shrine/heartColumn.vert';

export default class HeartColumn {
  private static readonly SEGMENTS = 24;
  private static readonly FLARE = 1.15; // base radius over top radius
  private static readonly EASE = 4; // per s the opacity closes on its target
  private static readonly HIDDEN = 0.004; // opacity below which the mesh is skipped

  private readonly material: THREE.ShaderMaterial;
  private readonly time: THREE.IUniform<number>; // s the column has stood
  private readonly fade: THREE.IUniform<number>;
  private readonly mesh: THREE.Mesh<
    THREE.CylinderGeometry,
    THREE.ShaderMaterial
  >;
  private opacity: number;
  private target: number;

  public constructor(parent: THREE.Object3D, foot: THREE.Vector3) {
    const { height, radius, color } = MAZE.heartColumn;
    this.opacity = 1;
    this.target = 1;
    this.time = { value: 0 };
    this.fade = { value: 1 };
    this.material = new THREE.ShaderMaterial({
      uniforms: {
        uTime: this.time,
        uOpacity: this.fade,
        uColor: { value: new THREE.Color(color) },
      },
      vertexShader: heartVertex,
      fragmentShader: heartFragment,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.mesh = new THREE.Mesh(
      new THREE.CylinderGeometry(
        radius,
        radius * HeartColumn.FLARE,
        height,
        HeartColumn.SEGMENTS,
        1,
        true,
      ),
      this.material,
    );
    this.mesh.position.set(foot.x, foot.y + height / 2, foot.z);
    parent.add(this.mesh);
  }

  public setTarget(opacity: number): void {
    this.target = opacity;
  }

  public update(delta: number): void {
    this.opacity +=
      (this.target - this.opacity) * Math.min(1, delta * HeartColumn.EASE);
    this.fade.value = this.opacity;
    this.time.value += delta;
    this.mesh.visible = this.opacity > HeartColumn.HIDDEN;
  }

  public destroy(): void {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.material.dispose();
  }
}
