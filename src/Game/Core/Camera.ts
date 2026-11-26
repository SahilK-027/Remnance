import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

export default class Camera {
  private readonly controls: OrbitControls;
  private readonly direction: THREE.Vector3;

  public readonly instance: THREE.PerspectiveCamera;

  public constructor(canvas: HTMLCanvasElement) {
    this.instance = new THREE.PerspectiveCamera(50, 1, 0.1, 1000);
    this.instance.position.set(4, 3, 6);
    this.controls = new OrbitControls(this.instance, canvas);
    this.controls.enableDamping = true;
    this.direction = new THREE.Vector3();
  }

  public get yaw(): number {
    this.instance.getWorldDirection(this.direction);
    return Math.atan2(this.direction.x, this.direction.z);
  }

  public follow(target: THREE.Vector3): void {
    this.instance.position.add(target).sub(this.controls.target);
    this.controls.target.copy(target);
    this.controls.update();
  }

  public resize(width: number, height: number): void {
    this.instance.aspect = width / height;
    this.instance.updateProjectionMatrix();
  }

  public destroy(): void {
    this.controls.dispose();
  }
}
