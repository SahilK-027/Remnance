import { EffectMaterial, EffectPass } from 'postprocessing';
import * as THREE from 'three';
import { LAYERS } from '../../Config/layers';
import type { HeatParams } from '../../Types/postFx';
import type Sun from '../World/Sky/Sun';
import HeatEffect from './HeatEffect';

export default class HeatView {
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly params: HeatParams;
  private readonly target: THREE.WebGLRenderTarget; // warm bodies alone, on a clear ground; 1 px while off to free its memory
  private readonly effect: HeatEffect;
  private readonly bufferSize: THREE.Vector2;
  private readonly savedClearColor: THREE.Color;
  private bodies: readonly THREE.Object3D[];
  private warmUp: number;

  public readonly pass: EffectPass;
  public isOn: boolean;

  public constructor(
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
    params: HeatParams,
  ) {
    this.scene = scene;
    this.camera = camera;
    this.params = params;
    const depthTexture = new THREE.DepthTexture(1, 1, THREE.UnsignedIntType);
    this.target = new THREE.WebGLRenderTarget(1, 1, { depthTexture });
    this.effect = new HeatEffect(this.target.texture, depthTexture);
    this.pass = new EffectPass(camera, this.effect);
    const material = this.pass.fullscreenMaterial;
    if (material instanceof EffectMaterial) material.encodeOutput = false;
    this.pass.enabled = false;
    this.bufferSize = new THREE.Vector2();
    this.savedClearColor = new THREE.Color();
    this.bodies = [];
    this.warmUp = 0;
    this.isOn = false;
  }

  public show(bodies: readonly THREE.Object3D[] | null): void {
    const isOn = bodies !== null;
    this.bodies = bodies ?? [];
    if (isOn === this.isOn) return;
    this.isOn = isOn;
    this.pass.enabled = isOn;
    this.warmUp = 0;
    if (isOn) this.tagLights();
    else this.target.setSize(1, 1);
  }

  public update(delta: number, midtone: number, sun: Sun | null): void {
    if (!this.isOn) return;
    this.warmUp = Math.min(1, this.warmUp + delta / this.params.warmUp);
    const { glow, patches } = this.params;
    if (sun) this.effect.sunDirection.copy(sun.direction);
    this.effect.setLook({
      midtone,
      glow,
      patches,
      warmUp: this.warmUp,
      sunVisible: sun?.uniforms.uSunVisible.value ?? 0,
    });
  }

  public render(renderer: THREE.WebGLRenderer): void {
    for (const body of this.bodies) {
      body.traverse((part) => {
        part.layers.enable(LAYERS.heat);
      });
    }
    renderer.getDrawingBufferSize(this.bufferSize);
    this.target.setSize(this.bufferSize.x, this.bufferSize.y);

    const { camera } = this;
    this.effect.clipToWorld.multiplyMatrices(
      camera.matrixWorld,
      camera.projectionMatrixInverse,
    );
    camera.getWorldDirection(this.effect.viewForward);
    const previousLayers = camera.layers.mask;
    const previousTarget = renderer.getRenderTarget();
    const previousAlpha = renderer.getClearAlpha();
    const previousShadowAuto = renderer.shadowMap.autoUpdate;
    renderer.getClearColor(this.savedClearColor);
    camera.layers.set(LAYERS.heat);
    renderer.shadowMap.autoUpdate = false;
    renderer.setClearColor(0x000000, 0);
    renderer.setRenderTarget(this.target);
    renderer.clear();
    renderer.render(this.scene, camera);
    renderer.setRenderTarget(previousTarget);
    renderer.setClearColor(this.savedClearColor, previousAlpha);
    renderer.shadowMap.autoUpdate = previousShadowAuto;
    camera.layers.mask = previousLayers;
  }

  public destroy(): void {
    this.pass.dispose();
    this.effect.dispose();
    this.target.depthTexture?.dispose();
    this.target.dispose();
  }

  private tagLights(): void {
    this.scene.traverse((object) => {
      if (object instanceof THREE.Light) object.layers.enable(LAYERS.heat);
    });
  }
}
