import * as THREE from 'three';
import { SHRINE_EFFECTS } from '../../../Config/shrines';
import { fitTarget, renderOffscreen } from '../../Utils/offscreen';
import PlanarMirror from '../../Utils/PlanarMirror';

export default class ShrineMirror {
  private static readonly MIN_CAMERA_HEIGHT = 0.05; // m above the surface; lower, the mirror is degenerate

  private readonly mirror: PlanarMirror;
  private readonly cameraPosition: THREE.Vector3;
  private readonly bufferSize: THREE.Vector2;
  private readonly savedClearColor: THREE.Color;
  private readonly hidden: THREE.Object3D[]; // the pool itself, never in its own mirror

  public readonly renderTarget: THREE.WebGLRenderTarget;
  public readonly textureMatrix: THREE.Matrix4; // world to mirror uv
  public readonly valid: THREE.IUniform<number>; // 1 while the target holds this view's mirror
  public level: number; // world y of the pool surface

  public constructor() {
    this.mirror = new PlanarMirror();
    this.cameraPosition = new THREE.Vector3();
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
      samples: SHRINE_EFFECTS.water.mirror.samples,
    });
    this.textureMatrix = this.mirror.textureMatrix;
    this.valid = { value: 0 };
    this.level = 0;
  }

  public hide(object: THREE.Object3D): void {
    this.hidden.push(object);
  }

  public render(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    main: THREE.PerspectiveCamera,
  ): void {
    this.cameraPosition.setFromMatrixPosition(main.matrixWorld);
    if (this.cameraPosition.y - this.level < ShrineMirror.MIN_CAMERA_HEIGHT) {
      this.valid.value = 0;
      return;
    }
    const { scale, clipBias } = SHRINE_EFFECTS.water.mirror;
    fitTarget(renderer, this.renderTarget, scale, this.bufferSize);
    this.mirror.place(main, this.cameraPosition, this.level);
    this.mirror.clipBelow(clipBias);
    for (const object of this.hidden) object.visible = false;
    renderOffscreen(
      renderer,
      scene,
      this.mirror.camera,
      this.renderTarget,
      0x000000,
      this.savedClearColor,
    );
    for (const object of this.hidden) object.visible = true;
    this.valid.value = 1;
  }

  public destroy(): void {
    this.renderTarget.dispose();
  }
}
