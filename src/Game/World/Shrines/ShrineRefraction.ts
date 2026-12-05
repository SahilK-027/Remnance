import * as THREE from 'three';
import { SHRINE_EFFECTS } from '../../../Config/shrines';
import { fitTarget, renderOffscreen } from '../../Utils/offscreen';

export default class ShrineRefraction {
  private readonly bufferSize: THREE.Vector2;
  private readonly savedClearColor: THREE.Color;
  private readonly hidden: THREE.Object3D[]; // the pool itself, so the view shows what lies under it

  public readonly renderTarget: THREE.WebGLRenderTarget;

  public constructor() {
    this.bufferSize = new THREE.Vector2();
    this.savedClearColor = new THREE.Color();
    this.hidden = [];
    this.renderTarget = new THREE.WebGLRenderTarget(4, 4, {
      type: THREE.HalfFloatType,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: true,
      stencilBuffer: false,
      generateMipmaps: false,
    });
  }

  public hide(object: THREE.Object3D): void {
    this.hidden.push(object);
  }

  public render(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
  ): void {
    const { scale } = SHRINE_EFFECTS.water.refraction;
    fitTarget(renderer, this.renderTarget, scale, this.bufferSize);
    for (const object of this.hidden) object.visible = false;
    renderOffscreen(
      renderer,
      scene,
      camera,
      this.renderTarget,
      0x000000,
      this.savedClearColor,
    );
    for (const object of this.hidden) object.visible = true;
  }

  public destroy(): void {
    this.renderTarget.dispose();
  }
}
