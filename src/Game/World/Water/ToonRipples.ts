import * as THREE from 'three';
import { LAYERS } from '../../../Config/layers';
import { WATER } from '../../../Config/water';
import fullscreenQuad from '../../../Shaders/Chunks/fullscreenQuad.vert';
import begin from '../../../Shaders/Patches/ToonRipple/begin.glsl';
import color from '../../../Shaders/Patches/ToonRipple/color.glsl';
import fragmentPars from '../../../Shaders/Patches/ToonRipple/fragmentPars.glsl';
import vertexPars from '../../../Shaders/Patches/ToonRipple/vertexPars.glsl';
import fieldFragment from '../../../Shaders/ToonRipples/field.frag';
import type { ToonRippleParams, ToonRipplesSetup } from '../../../Types/water';
import { createOverlayMaterial } from '../../Utils/overlayMaterial';
import WaterFinder from './WaterFinder';

export default class ToonRipples {
  private static readonly CACHE_KEY = 'toonRipple';
  private static readonly CAMERA_HEIGHT = 30; // m above the surface, the slice band sits around it
  private static readonly SURFACE_LIFT = 0.12; // m above the water, over the shore rings
  private static readonly MAX_DELTA = 0.05; // s of ageing per frame at most

  private readonly scene: THREE.Scene;
  private readonly waterFinder: WaterFinder;
  private readonly texelWorld: number;
  private readonly maskTarget: THREE.WebGLRenderTarget;
  private readonly maskCamera: THREE.OrthographicCamera;
  private readonly fieldScene: THREE.Scene;
  private readonly fieldCamera: THREE.OrthographicCamera;
  private readonly fieldMaterial: THREE.ShaderMaterial;
  private readonly fieldGeometry: THREE.PlaneGeometry;
  private readonly fieldUniforms: Record<string, THREE.IUniform>;
  private readonly savedClearColor: THREE.Color;
  private readonly casterMaterial: THREE.MeshBasicMaterial; // white cut drawn into the ripple mask
  private readonly casterMeshes: THREE.Mesh[];
  private readField: THREE.WebGLRenderTarget;
  private writeField: THREE.WebGLRenderTarget;
  private cleared: boolean;
  private started: boolean;
  private originX: number;
  private originZ: number;

  public readonly params: ToonRippleParams;
  public readonly uniforms: Record<string, THREE.IUniform>;
  public readonly field: THREE.IUniform<THREE.Texture>; // newest age field
  public readonly region: THREE.Vector4; // xy field origin, z side in m, w 1 once a field exists
  public readonly material: THREE.MeshLambertMaterial;
  public readonly mesh: THREE.Mesh;

  public constructor(setup: ToonRipplesSetup) {
    const { regionSize, targetSize } = WATER.toonRipples;
    this.scene = setup.scene;
    this.waterFinder = new WaterFinder(
      setup.heights,
      setup.heightSize,
      WATER.level + ToonRipples.SURFACE_LIFT,
    );
    this.texelWorld = regionSize / targetSize;
    this.params = ToonRipples.defaultParams();
    this.maskTarget = new THREE.WebGLRenderTarget(targetSize, targetSize, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: true,
      stencilBuffer: false,
      generateMipmaps: false,
    });
    this.maskCamera = ToonRipples.createMaskCamera();
    this.readField = ToonRipples.createFieldTarget();
    this.writeField = ToonRipples.createFieldTarget();
    this.field = { value: this.readField.texture };
    this.region = new THREE.Vector4(0, 0, regionSize, 0);
    this.fieldUniforms = {
      uPrevious: { value: this.readField.texture },
      uMask: { value: this.maskTarget.texture },
      uTexel: { value: new THREE.Vector2(1 / targetSize, 1 / targetSize) },
      uShift: { value: new THREE.Vector2() },
      uAgeTexel: { value: 0 },
      uAgeDelta: { value: 0 },
    };
    this.fieldMaterial = new THREE.ShaderMaterial({
      vertexShader: fullscreenQuad,
      fragmentShader: fieldFragment,
      uniforms: this.fieldUniforms,
      depthTest: false,
      depthWrite: false,
    });
    this.fieldGeometry = new THREE.PlaneGeometry(2, 2);
    const fieldQuad = new THREE.Mesh(this.fieldGeometry, this.fieldMaterial);
    fieldQuad.frustumCulled = false;
    this.fieldScene = new THREE.Scene();
    this.fieldScene.add(fieldQuad);
    this.fieldCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.savedClearColor = new THREE.Color();
    this.casterMaterial = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      fog: false,
      side: THREE.DoubleSide,
    });
    this.casterMeshes = [];
    this.cleared = false;
    this.started = false;
    this.originX = 0;
    this.originZ = 0;
    this.uniforms = this.createUniforms(setup.noise);
    this.applyDefaults();
    this.material = createOverlayMaterial(
      ToonRipples.CACHE_KEY,
      this.uniforms,
      { vertexPars, begin, fragmentPars, color },
    );
    this.mesh = ToonRipples.createMesh(this.material);
  }

  public addCaster(object: THREE.Object3D): void {
    const meshes: THREE.Mesh[] = [];
    object.traverse((child) => {
      if (child instanceof THREE.Mesh && child.visible) {
        meshes.push(child as THREE.Mesh);
      }
    });
    for (const mesh of meshes) {
      const caster = new THREE.Mesh(mesh.geometry, this.casterMaterial);
      caster.layers.set(LAYERS.ripple);
      mesh.add(caster);
      this.casterMeshes.push(caster);
    }
  }

  public setDirectionalCut(
    x: number,
    z: number,
    directionX: number,
    directionZ: number,
    strength: number,
  ): void {
    (this.uniforms.uCutOrigin?.value as THREE.Vector2).set(x, z);
    (this.uniforms.uCutDirection?.value as THREE.Vector2).set(
      directionX,
      directionZ,
    );
    this.set('uCutStrength', strength);
  }

  public update(focus: THREE.Vector3, delta: number): void {
    const { waveSpeed, rippleLife } = this.params;
    const { regionSize } = WATER.toonRipples;
    (this.uniforms.uTime as THREE.IUniform<number>).value += delta;
    this.setField(
      'uAgeDelta',
      Math.min(delta, ToonRipples.MAX_DELTA) / rippleLife,
    );
    this.setField('uAgeTexel', this.texelWorld / waveSpeed / rippleLife);

    const previousX = this.originX;
    const previousZ = this.originZ;
    const half = regionSize * 0.5;
    const texel = this.texelWorld;
    this.originX = Math.round((focus.x - half) / texel) * texel;
    this.originZ = Math.round((focus.z - half) / texel) * texel;
    const shift = this.fieldUniforms.uShift?.value as THREE.Vector2;
    if (this.started) {
      shift.set(
        (this.originX - previousX) / regionSize,
        -(this.originZ - previousZ) / regionSize,
      );
    } else {
      shift.set(0, 0);
      this.started = true;
    }

    const centerX = this.originX + half;
    const centerZ = this.originZ + half;
    this.mesh.position.set(
      centerX,
      WATER.level + ToonRipples.SURFACE_LIFT,
      centerZ,
    );
    this.maskCamera.position.set(
      centerX,
      WATER.level + ToonRipples.CAMERA_HEIGHT,
      centerZ,
    );
    this.maskCamera.updateMatrixWorld();
  }

  public render(renderer: THREE.WebGLRenderer): void {
    if (!this.started) return;
    const isIdle = !this.isWaterNear();
    if (isIdle && this.cleared && this.region.w === 0) return;
    const previousTarget = renderer.getRenderTarget();
    const previousAlpha = renderer.getClearAlpha();
    renderer.getClearColor(this.savedClearColor);
    const previousShadowAuto = renderer.shadowMap.autoUpdate;
    const previousAutoClear = renderer.autoClear;
    renderer.shadowMap.autoUpdate = false;
    renderer.autoClear = false;
    if (isIdle || !this.cleared) this.clearField(renderer);
    if (!isIdle) this.drawField(renderer);

    renderer.shadowMap.autoUpdate = previousShadowAuto;
    renderer.autoClear = previousAutoClear;
    renderer.setClearColor(this.savedClearColor, previousAlpha);
    renderer.setRenderTarget(previousTarget);
  }

  public applyDefaults(): void {
    const config = WATER.toonRipples;
    Object.assign(this.params, ToonRipples.defaultParams());
    (this.uniforms.uColor?.value as THREE.Color).setHex(config.color);
    this.set('uRingCount', config.ringCount);
    this.set('uSpeed', config.speed);
    this.set('uRingWidth', config.ringWidth);
    this.set('uBreakupThreshold', config.breakupThreshold);
    this.set('uBreakupScale', config.breakupScale);
    this.set('uOpacity', config.opacity);
    this.set('uContactOffset', config.contactOffset);
    this.set('uContactWidth', config.contactWidth);
    this.set('uContactTravel', config.contactTravel);
    this.set('uContactSpeed', config.contactSpeed);
    this.set('uContactBreak', config.contactBreak);
    this.set('uFleckOpacity', config.fleckOpacity);
  }

  public destroy(): void {
    this.maskTarget.dispose();
    this.readField.dispose();
    this.writeField.dispose();
    this.fieldMaterial.dispose();
    this.fieldGeometry.dispose();
    this.mesh.geometry.dispose();
    this.material.dispose();
    this.mesh.removeFromParent();
    for (const caster of this.casterMeshes) caster.removeFromParent();
    this.casterMaterial.dispose();
  }

  private isWaterNear(): boolean {
    const { regionSize, wakeMargin } = WATER.toonRipples;
    const half = regionSize * 0.5;
    return this.waterFinder.isNear(
      this.originX + half,
      this.originZ + half,
      half + wakeMargin,
    );
  }

  private drawField(renderer: THREE.WebGLRenderer): void {
    renderer.setClearColor(0x000000, 1);
    renderer.setRenderTarget(this.maskTarget);
    renderer.clear(true, true, false);
    renderer.render(this.scene, this.maskCamera);

    (this.fieldUniforms.uPrevious as THREE.IUniform<THREE.Texture>).value =
      this.readField.texture;
    renderer.setRenderTarget(this.writeField);
    renderer.render(this.fieldScene, this.fieldCamera);

    const written = this.writeField;
    this.writeField = this.readField;
    this.readField = written;
    this.field.value = written.texture;
    this.region.set(
      this.originX,
      this.originZ,
      WATER.toonRipples.regionSize,
      1,
    );
  }

  private clearField(renderer: THREE.WebGLRenderer): void {
    renderer.setClearColor(0xffffff, 1);
    for (const target of [this.readField, this.writeField]) {
      renderer.setRenderTarget(target);
      renderer.clear(true, false, false);
    }
    this.region.w = 0;
    this.cleared = true;
  }

  private createUniforms(noise: THREE.Texture): Record<string, THREE.IUniform> {
    const { targetSize } = WATER.toonRipples;
    return {
      uField: this.field,
      uNoise: { value: noise },
      uColor: { value: new THREE.Color() },
      uTime: { value: 0 },
      uRingCount: { value: 0 },
      uSpeed: { value: 0 },
      uRingWidth: { value: 0 },
      uBreakupThreshold: { value: 0 },
      uBreakupScale: { value: 0 },
      uOpacity: { value: 0 },
      uContactOffset: { value: 0 },
      uContactWidth: { value: 0 },
      uContactTravel: { value: 0 },
      uContactSpeed: { value: 0 },
      uContactBreak: { value: 0 },
      uFleckOpacity: { value: 0 },
      uCutOrigin: { value: new THREE.Vector2() },
      uCutDirection: { value: new THREE.Vector2(0, 1) },
      uCutStrength: { value: 0 },
      uFieldTexel: {
        value: new THREE.Vector2(1 / targetSize, 1 / targetSize),
      },
    };
  }

  private set(name: string, value: number): void {
    const uniform = this.uniforms[name];
    if (uniform) uniform.value = value;
  }

  private setField(name: string, value: number): void {
    const uniform = this.fieldUniforms[name];
    if (uniform) uniform.value = value;
  }

  private static createMaskCamera(): THREE.OrthographicCamera {
    const { regionSize, sliceBand } = WATER.toonRipples;
    const half = regionSize * 0.5;
    const height = ToonRipples.CAMERA_HEIGHT;
    const camera = new THREE.OrthographicCamera(
      -half,
      half,
      half,
      -half,
      height - sliceBand,
      height + sliceBand,
    );
    camera.rotation.x = -Math.PI / 2;
    camera.layers.set(LAYERS.ripple);
    return camera;
  }

  private static createFieldTarget(): THREE.WebGLRenderTarget {
    const { targetSize } = WATER.toonRipples;
    return new THREE.WebGLRenderTarget(targetSize, targetSize, {
      type: THREE.HalfFloatType,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: false,
      stencilBuffer: false,
      generateMipmaps: false,
    });
  }

  private static createMesh(material: THREE.Material): THREE.Mesh {
    const { regionSize } = WATER.toonRipples;
    const geometry = new THREE.PlaneGeometry(regionSize, regionSize);
    geometry.rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.frustumCulled = false;
    return mesh;
  }

  private static defaultParams(): ToonRippleParams {
    const { waveSpeed, rippleLife } = WATER.toonRipples;
    return { waveSpeed, rippleLife };
  }
}
