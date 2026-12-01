import * as THREE from 'three';
import { BOAT } from '../../../Config/boat';
import { WATER } from '../../../Config/water';
import trailMapFragment from '../../../Shaders/Boat/trailMap.frag';
import fullscreenQuad from '../../../Shaders/Chunks/fullscreenQuad.vert';
import begin from '../../../Shaders/Patches/BoatWake/begin.glsl';
import color from '../../../Shaders/Patches/BoatWake/color.glsl';
import fragmentPars from '../../../Shaders/Patches/BoatWake/fragmentPars.glsl';
import vertexPars from '../../../Shaders/Patches/BoatWake/vertexPars.glsl';
import type { BoatWakeParams, BoatWakeSetup } from '../../../Types/boat';
import { createOverlayMaterial } from '../../Utils/overlayMaterial';
import type ToonRipples from '../../World/Water/ToonRipples';

export default class BoatWake {
  private static readonly CACHE_KEY = 'boatWake';
  private static readonly FADE_SUB_RATE = 0.05; // per s, linear kill so the half-float tail reaches zero
  private static readonly STAMP_SPEED = 0.05; // share of max speed below which the stern stops stamping
  private static readonly STAMP_INTENSITY = 0.01;
  private static readonly ENERGY_FADES = 4; // fade times after the last stamp until the map is surely empty

  private readonly scene: THREE.Scene;
  private readonly ripples: ToonRipples | null;
  private readonly texelWorld: number; // m per trail texel
  private readonly trailUniforms: Record<string, THREE.IUniform>;
  private readonly trailScene: THREE.Scene;
  private readonly trailCamera: THREE.OrthographicCamera;
  private readonly trailMaterial: THREE.ShaderMaterial;
  private readonly trailGeometry: THREE.PlaneGeometry;
  private readonly uniforms: Record<string, THREE.IUniform>;
  private readonly material: THREE.MeshLambertMaterial;
  private readonly stern: THREE.Vector3;
  private readonly savedClearColor: THREE.Color;
  private readTarget: THREE.WebGLRenderTarget;
  private writeTarget: THREE.WebGLRenderTarget;
  private originX: number; // m, region min corner snapped to whole texels
  private originZ: number;
  private regionReady: boolean;
  private lastSternX: number;
  private lastSternZ: number;
  private emitSign: number; // 1 stamps behind the stern, -1 behind the bow in reverse, 0 before the first move
  private lastEmitSign: number;
  private intensity: number; // 0..1, smoothed stern speed
  private energy: number; // s until the map is surely all zero
  private cleared: boolean; // GPU memory starts uninitialised
  private clearPending: boolean;
  private drawPending: boolean;

  public readonly params: BoatWakeParams;
  public readonly mesh: THREE.Mesh;

  public constructor(setup: BoatWakeSetup) {
    const { regionSize, targetSize } = BOAT.wake;
    this.scene = setup.scene;
    this.ripples = setup.ripples;
    this.params = BoatWake.defaultParams();
    this.texelWorld = regionSize / targetSize;
    this.readTarget = BoatWake.createTarget();
    this.writeTarget = BoatWake.createTarget();
    this.trailUniforms = {
      uPrevious: { value: this.readTarget.texture },
      uShift: { value: new THREE.Vector2() },
      uTexel: { value: new THREE.Vector2(1 / targetSize, 1 / targetSize) },
      uDecay: { value: 1 },
      uFadeSub: { value: 0 },
      uDiffusion: { value: 0 },
      uExpand: { value: 0 },
      uStampPosition: { value: new THREE.Vector2(-10, -10) },
      uStampPrevious: { value: new THREE.Vector2(-10, -10) },
      uStampRadius: { value: 0 },
      uStampStrength: { value: 0 },
    };
    this.trailMaterial = new THREE.ShaderMaterial({
      vertexShader: fullscreenQuad,
      fragmentShader: trailMapFragment,
      uniforms: this.trailUniforms,
      depthTest: false,
      depthWrite: false,
    });
    this.trailGeometry = new THREE.PlaneGeometry(2, 2);
    this.trailScene = new THREE.Scene();
    this.trailCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.uniforms = {
      uTrail: { value: this.readTarget.texture },
      uRegionOrigin: { value: new THREE.Vector2() },
      uRegionSize: { value: regionSize },
      uOpacity: { value: 0 },
      uFoamScale: { value: 0 },
      uFoamColor: { value: new THREE.Color() },
      uTime: { value: 0 },
    };
    this.material = createOverlayMaterial(BoatWake.CACHE_KEY, this.uniforms, {
      vertexPars,
      begin,
      fragmentPars,
      color,
    });
    this.mesh = BoatWake.createMesh(this.material);
    this.stern = new THREE.Vector3();
    this.savedClearColor = new THREE.Color();
    this.originX = 0;
    this.originZ = 0;
    this.regionReady = false;
    this.lastSternX = 0;
    this.lastSternZ = 0;
    this.emitSign = 0;
    this.lastEmitSign = 0;
    this.intensity = 0;
    this.energy = 0;
    this.cleared = false;
    this.clearPending = false;
    this.drawPending = false;

    this.setTrailQuad();
    this.applyParams();
    this.scene.add(this.mesh);
  }

  public applyParams(): void {
    const { params } = this;
    this.set('uOpacity', params.opacity);
    this.set('uFoamScale', params.foamScale);
    (this.uniforms.uFoamColor?.value as THREE.Color).set(params.foamColor);
    this.setTrail('uDiffusion', params.diffusion);
    this.setTrail('uStampRadius', params.stampRadius / BOAT.wake.regionSize);
  }

  public resetParams(): void {
    Object.assign(this.params, BoatWake.defaultParams());
    this.applyParams();
  }

  public update(
    delta: number,
    boat: THREE.Object3D,
    speed: number,
    maxSpeed: number,
    riding: boolean,
  ): void {
    const { wake } = BOAT;
    const { params } = this;
    (this.uniforms.uTime as THREE.IUniform<number>).value += delta;

    const stern = this.sternPosition(boat, speed);
    if (this.emitSign !== this.lastEmitSign) {
      this.lastEmitSign = this.emitSign;
      this.lastSternX = stern.x;
      this.lastSternZ = stern.z;
    }
    if (!this.regionReady) {
      this.regionReady = true;
      this.snapRegion(boat.position.x, boat.position.z);
      this.lastSternX = stern.x;
      this.lastSternZ = stern.z;
    }

    const sternSpeed =
      delta > 0
        ? Math.hypot(stern.x - this.lastSternX, stern.z - this.lastSternZ) /
          delta
        : 0;
    const speedShare = riding ? Math.min(sternSpeed / maxSpeed, 1) : 0;
    const rate =
      speedShare > this.intensity ? wake.fadeInRate : wake.fadeOutRate;
    this.intensity += (speedShare - this.intensity) * Math.min(1, rate * delta);

    const sign = this.emitSign || 1;
    this.ripples?.setDirectionalCut(
      boat.position.x,
      boat.position.z,
      Math.sin(boat.rotation.y) * sign,
      Math.cos(boat.rotation.y) * sign,
      Math.min(this.intensity * 2, 1),
    );

    const stamping =
      speedShare > BoatWake.STAMP_SPEED &&
      this.intensity > BoatWake.STAMP_INTENSITY;
    if (stamping) this.energy = params.fadeTime * BoatWake.ENERGY_FADES;
    else this.energy = Math.max(0, this.energy - delta);

    if (this.energy <= 0) {
      if (this.mesh.visible) this.clearPending = true;
      this.mesh.visible = false;
      this.drawPending = false;
      this.lastSternX = stern.x;
      this.lastSternZ = stern.z;
      return;
    }

    const previousX = this.originX;
    const previousZ = this.originZ;
    this.snapRegion(boat.position.x, boat.position.z);
    (this.trailUniforms.uShift?.value as THREE.Vector2).set(
      (this.originX - previousX) / wake.regionSize,
      (this.originZ - previousZ) / wake.regionSize,
    );
    this.setTrail('uDecay', Math.exp(-delta / params.fadeTime));
    this.setTrail('uFadeSub', delta * BoatWake.FADE_SUB_RATE);
    this.setTrail(
      'uExpand',
      Math.min((params.spreadSpeed * delta) / this.texelWorld, 1),
    );
    (this.trailUniforms.uStampPrevious?.value as THREE.Vector2).set(
      (this.lastSternX - this.originX) / wake.regionSize,
      (this.lastSternZ - this.originZ) / wake.regionSize,
    );
    (this.trailUniforms.uStampPosition?.value as THREE.Vector2).set(
      (stern.x - this.originX) / wake.regionSize,
      (stern.z - this.originZ) / wake.regionSize,
    );
    this.setTrail('uStampStrength', stamping ? this.intensity : 0);
    this.lastSternX = stern.x;
    this.lastSternZ = stern.z;

    (this.uniforms.uRegionOrigin?.value as THREE.Vector2).set(
      this.originX,
      this.originZ,
    );
    this.mesh.position.set(
      this.originX + wake.regionSize / 2,
      WATER.level + params.yOffset,
      this.originZ + wake.regionSize / 2,
    );
    this.mesh.visible = true;
    this.drawPending = true;
  }

  public render(renderer: THREE.WebGLRenderer): void {
    if (!this.cleared || this.clearPending) this.clear(renderer);
    if (!this.drawPending) return;
    this.drawPending = false;

    (this.trailUniforms.uPrevious as THREE.IUniform<THREE.Texture>).value =
      this.readTarget.texture;
    const previousTarget = renderer.getRenderTarget();
    renderer.setRenderTarget(this.writeTarget);
    renderer.render(this.trailScene, this.trailCamera);
    renderer.setRenderTarget(previousTarget);

    const written = this.writeTarget;
    this.writeTarget = this.readTarget;
    this.readTarget = written;
    (this.uniforms.uTrail as THREE.IUniform<THREE.Texture>).value =
      written.texture;
  }

  public destroy(): void {
    this.readTarget.dispose();
    this.writeTarget.dispose();
    this.trailMaterial.dispose();
    this.trailGeometry.dispose();
    this.mesh.geometry.dispose();
    this.material.dispose();
    this.mesh.removeFromParent();
  }

  private sternPosition(boat: THREE.Object3D, speed: number): THREE.Vector3 {
    if (speed < 0) this.emitSign = -1;
    else if (speed > 0) this.emitSign = 1;
    const offset = BOAT.wake.sternOffset * (this.emitSign || 1);
    const yaw = boat.rotation.y;
    this.stern.x = boat.position.x - Math.sin(yaw) * offset;
    this.stern.z = boat.position.z - Math.cos(yaw) * offset;
    return this.stern;
  }

  private snapRegion(centerX: number, centerZ: number): void {
    const half = BOAT.wake.regionSize / 2;
    const texel = this.texelWorld;
    this.originX = Math.round((centerX - half) / texel) * texel;
    this.originZ = Math.round((centerZ - half) / texel) * texel;
  }

  private clear(renderer: THREE.WebGLRenderer): void {
    const previousTarget = renderer.getRenderTarget();
    const previousAlpha = renderer.getClearAlpha();
    renderer.getClearColor(this.savedClearColor);
    renderer.setClearColor(0x000000, 1);
    for (const target of [this.readTarget, this.writeTarget]) {
      renderer.setRenderTarget(target);
      renderer.clear(true, false, false);
    }
    renderer.setRenderTarget(previousTarget);
    renderer.setClearColor(this.savedClearColor, previousAlpha);
    this.cleared = true;
    this.clearPending = false;
  }

  private setTrailQuad(): void {
    const quad = new THREE.Mesh(this.trailGeometry, this.trailMaterial);
    quad.frustumCulled = false;
    this.trailScene.add(quad);
  }

  private set(name: string, value: number): void {
    const uniform = this.uniforms[name];
    if (uniform) uniform.value = value;
  }

  private setTrail(name: string, value: number): void {
    const uniform = this.trailUniforms[name];
    if (uniform) uniform.value = value;
  }

  private static createTarget(): THREE.WebGLRenderTarget {
    const { targetSize } = BOAT.wake;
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
    const { regionSize } = BOAT.wake;
    const geometry = new THREE.PlaneGeometry(regionSize, regionSize);
    geometry.rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.visible = false;
    return mesh;
  }

  private static defaultParams(): BoatWakeParams {
    const { wake } = BOAT;
    return {
      opacity: wake.opacity,
      foamScale: wake.foamScale,
      foamColor: wake.foamColor,
      yOffset: wake.yOffset,
      fadeTime: wake.fadeTime,
      spreadSpeed: wake.spreadSpeed,
      diffusion: wake.diffusion,
      stampRadius: wake.stampRadius,
    };
  }
}
