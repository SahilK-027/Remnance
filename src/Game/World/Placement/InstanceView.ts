import * as THREE from 'three';
import { WATER } from '../../../Config/water';

export default class InstanceView {
  private static readonly STRIDE = 4; // x, y, z, radius per instance sphere

  private readonly viewFrustum: THREE.Frustum;
  private readonly shadowFrustum: THREE.Frustum;
  private readonly projection: THREE.Matrix4;
  private readonly sphere: THREE.Sphere;

  public constructor() {
    this.viewFrustum = new THREE.Frustum();
    this.shadowFrustum = new THREE.Frustum();
    this.projection = new THREE.Matrix4();
    this.sphere = new THREE.Sphere();
  }

  public canCastShadow(
    spheres: Float32Array,
    instance: number,
    slack: number,
  ): boolean {
    this.placeSphere(spheres, instance, slack);
    return this.shadowFrustum.intersectsSphere(this.sphere);
  }

  public sees(spheres: Float32Array, instance: number, slack: number): boolean {
    const { sphere, viewFrustum } = this;
    this.placeSphere(spheres, instance, slack);
    if (viewFrustum.intersectsSphere(sphere)) return true;
    sphere.center.y = 2 * WATER.level - sphere.center.y;
    return viewFrustum.intersectsSphere(sphere);
  }

  public update(camera: THREE.Camera, shadowFrustum: THREE.Frustum): void {
    camera.updateMatrixWorld();
    this.projection.multiplyMatrices(
      camera.projectionMatrix,
      camera.matrixWorldInverse,
    );
    this.viewFrustum.setFromProjectionMatrix(this.projection);
    this.shadowFrustum.copy(shadowFrustum);
  }

  private placeSphere(
    spheres: Float32Array,
    instance: number,
    slack: number,
  ): void {
    const row = instance * InstanceView.STRIDE;
    this.sphere.center.fromArray(spheres, row);
    this.sphere.radius = (spheres[row + 3] ?? 0) + slack;
  }
}
