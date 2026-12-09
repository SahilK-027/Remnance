import * as THREE from 'three';
import { isDebugMode } from '../Utils/debugMode';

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
    this.instance.info.autoReset = false;
    this.instance.debug.checkShaderErrors = isDebugMode();
  }

  public get context(): WebGL2RenderingContext {
    const context = this.instance.getContext();
    if (!(context instanceof WebGL2RenderingContext))
      throw new Error('The renderer needs WebGL 2');
    return context;
  }

  public setAnimationLoop(callback: XRFrameRequestCallback | null): void {
    this.instance.setAnimationLoop(callback);
  }

  public beginFrame(): void {
    this.instance.info.reset();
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
