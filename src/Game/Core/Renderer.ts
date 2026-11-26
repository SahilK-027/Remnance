import * as THREE from 'three';

export default class Renderer {
  public readonly instance: THREE.WebGLRenderer;

  public constructor(canvas: HTMLCanvasElement) {
    this.instance = new THREE.WebGLRenderer({
      canvas,
      antialias: false,
      powerPreference: 'high-performance',
    });
    this.instance.shadowMap.enabled = true;
    this.instance.shadowMap.type = THREE.PCFShadowMap;
  }

  public setAnimationLoop(callback: XRFrameRequestCallback | null): void {
    this.instance.setAnimationLoop(callback);
  }

  public render(scene: THREE.Scene, camera: THREE.Camera): void {
    this.instance.render(scene, camera);
  }

  public resize(width: number, height: number, dpr: number): void {
    this.instance.setPixelRatio(dpr);
    this.instance.setSize(width, height);
  }

  public destroy(): void {
    this.setAnimationLoop(null);
    this.instance.dispose();
  }
}
