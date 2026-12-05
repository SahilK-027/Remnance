import * as THREE from 'three';
import { LAYERS } from '../../../Config/layers';
import { TERRAIN } from '../../../Config/terrain';
import { WATER } from '../../../Config/water';
import type {
  WaterReflectionParams,
  WaterReflectionSetup,
} from '../../../Types/water';
import { fitTarget, renderOffscreen } from '../../Utils/offscreen';
import PlanarMirror from '../../Utils/PlanarMirror';

export default class WaterReflection {
  private static readonly MIN_CAMERA_HEIGHT = 0.05; // m above the surface; lower, the mirror is degenerate
  private static readonly MIN_FORWARD = 0.2; // horizontal view length below which only the radius is tested
  private static readonly SAMPLE_STRIDE = 2; // height vertices skipped per mask sample

  private readonly scene: THREE.Scene;
  private readonly starsOpacity: THREE.IUniform<number>;
  private readonly fogViewInverse: THREE.Matrix4;
  private readonly horizonColor: THREE.Color;
  private readonly mirror: PlanarMirror;
  private readonly mask: Uint8Array; // 1 where any bed sample in the cell is under water
  private readonly cameraPosition: THREE.Vector3;
  private readonly forward: THREE.Vector3;
  private readonly bufferSize: THREE.Vector2;
  private readonly savedClearColor: THREE.Color;
  private readonly savedFogView: THREE.Matrix4;
  private frame: number;

  public readonly params: WaterReflectionParams;
  public readonly renderTarget: THREE.WebGLRenderTarget;
  public readonly textureMatrix: THREE.Matrix4; // world to mirror uv
  public readonly valid: THREE.IUniform<number>; // 1 while the target holds this view's mirror
  public readonly size: THREE.Vector2; // target texels
  public rendered: boolean;

  public constructor(setup: WaterReflectionSetup) {
    this.scene = setup.scene;
    this.starsOpacity = setup.starsOpacity;
    this.fogViewInverse = setup.fogViewInverse;
    this.horizonColor = setup.horizonColor;
    this.params = WaterReflection.defaultParams();
    this.mirror = new PlanarMirror();
    this.mirror.camera.layers.set(LAYERS.reflection);
    this.renderTarget = new THREE.WebGLRenderTarget(4, 4, {
      type: THREE.HalfFloatType,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: true,
      stencilBuffer: false,
      generateMipmaps: false,
      samples: WATER.reflection.samples,
    });
    this.textureMatrix = this.mirror.textureMatrix;
    this.valid = { value: 0 };
    this.size = new THREE.Vector2(4, 4);
    this.mask = WaterReflection.buildMask(setup.heights, setup.heightSize);
    this.cameraPosition = new THREE.Vector3();
    this.forward = new THREE.Vector3();
    this.bufferSize = new THREE.Vector2();
    this.savedClearColor = new THREE.Color();
    this.savedFogView = new THREE.Matrix4();
    this.frame = 0;
    this.rendered = false;
  }

  public tag(object: THREE.Object3D): void {
    object.traverse((child) => {
      if (child.layers.isEnabled(LAYERS.ripple)) return;
      child.layers.enable(LAYERS.reflection);
    });
  }

  public tagOnly(object: THREE.Object3D): void {
    object.traverse((child) => {
      child.layers.set(LAYERS.reflection);
    });
  }

  public resetParams(): void {
    Object.assign(this.params, WaterReflection.defaultParams());
  }

  public render(
    renderer: THREE.WebGLRenderer,
    main: THREE.PerspectiveCamera,
  ): void {
    this.rendered = false;
    this.cameraPosition.setFromMatrixPosition(main.matrixWorld);
    const above = this.cameraPosition.y - WATER.level;
    if (
      !this.params.enabled ||
      above < WaterReflection.MIN_CAMERA_HEIGHT ||
      !this.isWaterInView(main)
    ) {
      this.valid.value = 0;
      return;
    }
    const interval = Math.max(1, Math.round(this.params.updateEvery));
    if (this.valid.value > 0 && this.frame++ % interval !== 0) return;

    this.resize(renderer);
    this.mirror.place(main, this.cameraPosition, WATER.level);
    this.mirror.clipBelow(WATER.reflection.clipBias);
    this.draw(renderer);
    this.valid.value = 1;
    this.rendered = true;
  }

  public destroy(): void {
    this.renderTarget.dispose();
  }

  private isWaterInView(main: THREE.PerspectiveCamera): boolean {
    const { width, depth } = TERRAIN;
    const cells = WATER.reflection.maskCells;
    const cellX = width / cells;
    const cellZ = depth / cells;
    const { x: px, z: pz } = this.cameraPosition;
    const radius = this.params.maxDistance;

    main.getWorldDirection(this.forward);
    const length = Math.hypot(this.forward.x, this.forward.z);
    const hasDirection = length > WaterReflection.MIN_FORWARD;
    const forwardX = hasDirection ? this.forward.x / length : 0;
    const forwardZ = hasDirection ? this.forward.z / length : 0;
    const halfVertical = THREE.MathUtils.degToRad(main.fov * 0.5);
    const halfHorizontal =
      Math.atan(Math.tan(halfVertical) * main.aspect) +
      WATER.reflection.viewMargin;
    const cosHalf = Math.cos(Math.min(halfHorizontal, Math.PI));
    const nearRadius = Math.max(cellX, cellZ) * 2;

    const x0 = Math.max(0, Math.floor((px - radius + width * 0.5) / cellX));
    const x1 = Math.min(
      cells - 1,
      Math.floor((px + radius + width * 0.5) / cellX),
    );
    const z0 = Math.max(0, Math.floor((pz - radius + depth * 0.5) / cellZ));
    const z1 = Math.min(
      cells - 1,
      Math.floor((pz + radius + depth * 0.5) / cellZ),
    );
    const radiusSq = radius * radius;
    for (let z = z0; z <= z1; z++) {
      const dz = (z + 0.5) * cellZ - depth * 0.5 - pz;
      for (let x = x0; x <= x1; x++) {
        if (!this.mask[z * cells + x]) continue;
        const dx = (x + 0.5) * cellX - width * 0.5 - px;
        const distanceSq = dx * dx + dz * dz;
        if (distanceSq > radiusSq) continue;
        if (!hasDirection || distanceSq < nearRadius * nearRadius) return true;
        if (
          (dx * forwardX + dz * forwardZ) / Math.sqrt(distanceSq) >=
          cosHalf
        ) {
          return true;
        }
      }
    }
    return false;
  }

  private resize(renderer: THREE.WebGLRenderer): void {
    const dpr = Math.max(renderer.getPixelRatio(), 1e-3);
    const { scale, minCssScale } = this.params;
    const share = Math.min(1, Math.max(scale, minCssScale / dpr));
    fitTarget(renderer, this.renderTarget, share, this.bufferSize);
    this.size.set(this.renderTarget.width, this.renderTarget.height);
  }

  private draw(renderer: THREE.WebGLRenderer): void {
    this.savedFogView.copy(this.fogViewInverse);
    this.fogViewInverse.copy(this.mirror.camera.matrixWorld);
    const previousStars = this.starsOpacity.value;
    this.starsOpacity.value = 0;
    renderOffscreen(
      renderer,
      this.scene,
      this.mirror.camera,
      this.renderTarget,
      this.horizonColor,
      this.savedClearColor,
    );
    this.starsOpacity.value = previousStars;
    this.fogViewInverse.copy(this.savedFogView);
  }

  private static buildMask(heights: Float32Array, size: number): Uint8Array {
    const cells = WATER.reflection.maskCells;
    const mask = new Uint8Array(cells * cells);
    const share = cells / size;
    const stride = WaterReflection.SAMPLE_STRIDE;
    for (let row = 0; row < size; row += stride) {
      const maskRow = Math.min(cells - 1, Math.floor(row * share)) * cells;
      for (let col = 0; col < size; col += stride) {
        if ((heights[row * size + col] ?? 0) < WATER.level) {
          mask[maskRow + Math.min(cells - 1, Math.floor(col * share))] = 1;
        }
      }
    }
    return mask;
  }

  private static defaultParams(): WaterReflectionParams {
    const { enabled, scale, minCssScale, updateEvery, maxDistance } =
      WATER.reflection;
    return { enabled, scale, minCssScale, updateEvery, maxDistance };
  }
}
