import * as THREE from 'three';

/** Wraps THREE.PerspectiveCamera, for game's view rendering. */
export default class Camera {
  public readonly instance: THREE.PerspectiveCamera;

  public constructor() {
    this.instance = new THREE.PerspectiveCamera(50, 1, 0.1, 100);
    this.instance.position.set(0, 0, 4);
  }

  public resize(width: number, height: number): void {
    this.instance.aspect = width / height;
    this.instance.updateProjectionMatrix();
  }
}
