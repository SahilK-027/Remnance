import * as THREE from 'three';
import { PLAYER } from '../../../Config/player';
import { createColliderViewMaterial } from '../../Core/Physics/colliderViewMaterial';

export default class PlayerColliderView {
  private static readonly CAP_SEGMENTS = 6;
  private static readonly RADIAL_SEGMENTS = 12;

  private readonly scene: THREE.Scene;
  private mesh: THREE.Mesh<
    THREE.CapsuleGeometry,
    THREE.MeshBasicMaterial
  > | null;

  public constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.mesh = null;
  }

  public show(show: boolean): void {
    if (show) this.create();
    else this.remove();
  }

  public update(centre: THREE.Vector3): void {
    this.mesh?.position.copy(centre);
  }

  public destroy(): void {
    this.remove();
  }

  private create(): void {
    if (this.mesh) return;

    const { radius, height } = PLAYER;
    this.mesh = new THREE.Mesh(
      new THREE.CapsuleGeometry(
        radius,
        height - radius * 2,
        PlayerColliderView.CAP_SEGMENTS,
        PlayerColliderView.RADIAL_SEGMENTS,
      ),
      createColliderViewMaterial(),
    );
    this.scene.add(this.mesh);
  }

  private remove(): void {
    if (!this.mesh) return;

    this.scene.remove(this.mesh);
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.mesh = null;
  }
}
