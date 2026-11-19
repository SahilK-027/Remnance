import * as THREE from 'three';

/** Wraps THREE.WebGLRenderer, draws scene, and handles animation loop. */
export default class Renderer {
  public readonly instance: THREE.WebGLRenderer;

  public constructor(canvas: HTMLCanvasElement) {
    this.instance = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
    });
  }

  public setAnimationLoop(callback: XRFrameRequestCallback | null): void {
    this.instance.setAnimationLoop(callback);
  }

  public render(scene: THREE.Scene, camera: THREE.Camera): void {
    this.instance.render(scene, camera);
  }

  public resize(width: number, height: number, pixelRatio: number): void {
    this.instance.setPixelRatio(pixelRatio);
    this.instance.setSize(width, height);
  }

  public destroy(): void {
    this.setAnimationLoop(null);
    this.instance.dispose();
  }
}
