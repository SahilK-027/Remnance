import * as THREE from 'three';
import { LAYERS } from '../../../Config/layers';
import { TERRAIN } from '../../../Config/terrain';
import { WATER } from '../../../Config/water';
import type {
  WaterReflectionParams,
  WaterReflectionSetup,
} from '../../../Types/water';

export default class WaterReflection {
  private static readonly UP = new THREE.Vector3(0, 1, 0);
  private static readonly MIN_CAMERA_HEIGHT = 0.05; // m above the surface; lower, the mirror is degenerate
  private static readonly MIN_FORWARD = 0.2; // horizontal view length below which only the radius is tested
  private static readonly SAMPLE_STRIDE = 2; // height vertices skipped per mask sample

  private readonly scene: THREE.Scene;
  private readonly starsOpacity: THREE.IUniform<number>;
  private readonly fogViewInverse: THREE.Matrix4;
  private readonly horizonColor: THREE.Color;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly mask: Uint8Array; // 1 where any bed sample in the cell is under water
  private readonly plane: THREE.Plane;
  private readonly planePoint: THREE.Vector3;
  private readonly cameraPosition: THREE.Vector3;
  private readonly rotation: THREE.Matrix4;
  private readonly lookAt: THREE.Vector3;
  private readonly target: THREE.Vector3;
  private readonly clipPlane: THREE.Vector4;
  private readonly clipCorner: THREE.Vector4;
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
    this.camera = new THREE.PerspectiveCamera();
    this.camera.layers.set(LAYERS.reflection);
    this.renderTarget = new THREE.WebGLRenderTarget(4, 4, {
      type: THREE.HalfFloatType,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: true,
      stencilBuffer: false,
      generateMipmaps: false,
      samples: WATER.reflection.samples,
    });
    this.textureMatrix = new THREE.Matrix4();
    this.valid = { value: 0 };
    this.size = new THREE.Vector2(4, 4);
    this.mask = WaterReflection.buildMask(setup.heights, setup.heightSize);
    this.plane = new THREE.Plane();
    this.planePoint = new THREE.Vector3();
    this.cameraPosition = new THREE.Vector3();
    this.rotation = new THREE.Matrix4();
    this.lookAt = new THREE.Vector3();
    this.target = new THREE.Vector3();
    this.clipPlane = new THREE.Vector4();
    this.clipCorner = new THREE.Vector4();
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
    this.placeCamera(main);
    this.clipBelowSurface();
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
    renderer.getDrawingBufferSize(this.bufferSize);
    const dpr = Math.max(renderer.getPixelRatio(), 1e-3);
    const { scale, minCssScale } = this.params;
    const share = Math.min(1, Math.max(scale, minCssScale / dpr));
    const width = Math.max(2, Math.round(this.bufferSize.x * share));
    const height = Math.max(2, Math.round(this.bufferSize.y * share));
    if (
      this.renderTarget.width !== width ||
      this.renderTarget.height !== height
    ) {
      this.renderTarget.setSize(width, height);
    }
    this.size.set(width, height);
  }

  private placeCamera(main: THREE.PerspectiveCamera): void {
    const up = WaterReflection.UP;
    const camera = this.camera;
    const point = this.planePoint.set(0, WATER.level, 0);
    this.rotation.extractRotation(main.matrixWorld);
    camera.position
      .subVectors(point, this.cameraPosition)
      .reflect(up)
      .negate()
      .add(point);
    this.lookAt
      .set(0, 0, -1)
      .applyMatrix4(this.rotation)
      .add(this.cameraPosition);
    this.target.subVectors(point, this.lookAt).reflect(up).negate().add(point);
    camera.up.set(0, 1, 0).applyMatrix4(this.rotation).reflect(up);
    camera.lookAt(this.target);
    camera.near = main.near;
    camera.far = main.far;
    camera.fov = main.fov;
    camera.aspect = main.aspect;
    camera.updateMatrixWorld();
    camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
    camera.projectionMatrix.copy(main.projectionMatrix);
    this.textureMatrix
      .set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
      .multiply(camera.projectionMatrix)
      .multiply(camera.matrixWorldInverse);
  }

  private clipBelowSurface(): void {
    const camera = this.camera;
    this.planePoint.y -= WATER.reflection.clipBias;
    this.plane
      .setFromNormalAndCoplanarPoint(WaterReflection.UP, this.planePoint)
      .applyMatrix4(camera.matrixWorldInverse);
    const clip = this.clipPlane.set(
      this.plane.normal.x,
      this.plane.normal.y,
      this.plane.normal.z,
      this.plane.constant,
    );
    const elements = camera.projectionMatrix.elements;
    const corner = this.clipCorner.set(
      (Math.sign(clip.x) + elements[8]) / elements[0],
      (Math.sign(clip.y) + elements[9]) / elements[5],
      -1,
      (1 + elements[10]) / elements[14],
    );
    clip.multiplyScalar(2 / clip.dot(corner));
    elements[2] = clip.x;
    elements[6] = clip.y;
    elements[10] = clip.z + 1;
    elements[14] = clip.w;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  }

  private draw(renderer: THREE.WebGLRenderer): void {
    const previousTarget = renderer.getRenderTarget();
    const previousAlpha = renderer.getClearAlpha();
    renderer.getClearColor(this.savedClearColor);
    const previousShadowAuto = renderer.shadowMap.autoUpdate;
    const previousAutoClear = renderer.autoClear;
    this.savedFogView.copy(this.fogViewInverse);
    this.fogViewInverse.copy(this.camera.matrixWorld);
    const previousStars = this.starsOpacity.value;
    this.starsOpacity.value = 0;

    renderer.shadowMap.autoUpdate = false;
    renderer.autoClear = true;
    renderer.setRenderTarget(this.renderTarget);
    renderer.setClearColor(this.horizonColor, 1);
    renderer.clear(true, true, false);
    renderer.render(this.scene, this.camera);

    this.starsOpacity.value = previousStars;
    this.fogViewInverse.copy(this.savedFogView);
    renderer.shadowMap.autoUpdate = previousShadowAuto;
    renderer.autoClear = previousAutoClear;
    renderer.setClearColor(this.savedClearColor, previousAlpha);
    renderer.setRenderTarget(previousTarget);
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
