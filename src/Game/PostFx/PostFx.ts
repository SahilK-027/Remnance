import {
  BlendFunction,
  type Effect,
  EffectComposer,
  EffectPass,
  RenderPass,
  ToneMappingEffect,
  ToneMappingMode,
} from 'postprocessing';
import * as THREE from 'three';
import { PHOTO } from '../../Config/photo';
import { POST_FX } from '../../Config/postFx';
import { SCOPE } from '../../Config/scope';
import type {
  PhotoDetail,
  PhotoLens,
  PhotoLook,
  PhotoSheetLayout,
} from '../../Types/photo';
import type { DayBlend, PostFxParams } from '../../Types/postFx';
import { frameShare } from '../Utils/smoothing';
import type Sun from '../World/Sky/Sun';
import ColorGradeEffect from './ColorGradeEffect';
import DepthProbe from './DepthProbe';
import HeatView from './HeatView';
import PhotoFocusEffect from './PhotoFocusEffect';
import PhotoLookEffect from './PhotoLookEffect';
import SprintEffect from './SprintEffect';
import SunBloomEffect from './SunBloomEffect';
import SunGodRaysEffect from './SunGodRaysEffect';

export default class PostFx {
  private static readonly SPRINT_SNAP = 0.001;
  private static readonly SUN_GLOW_MARGIN = 4; // bloom and rays stay on while the sun is this many mesh radii off screen

  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly composer: EffectComposer;
  private readonly bloom: SunBloomEffect;
  private readonly sprint: SprintEffect;
  private readonly toneMapping: ToneMappingEffect;
  private readonly grade: ColorGradeEffect;
  private readonly heat: HeatView;
  private readonly photoFocus: PhotoFocusEffect;
  private readonly photoLook: PhotoLookEffect;
  private readonly focusPass: EffectPass; // sits before the main effects, so bright spots blur before toning
  private readonly lookPass: EffectPass;
  private readonly blendFunctions: Map<Effect, BlendFunction>; // each effect's own blend, restored when switched back on
  private readonly viewProjection: THREE.Matrix4;
  private readonly frustum: THREE.Frustum;
  private readonly sunSphere: THREE.Sphere;
  private readonly dayBlend: THREE.Vector3; // day, golden and night shares by sun height
  private godRays: SunGodRaysEffect | null;
  private sun: Sun | null;
  private effectPass: EffectPass | null;
  private isPhoto: boolean;
  private indoors: boolean; // shrine halls render straight to the screen, no outdoor grade

  public readonly params: PostFxParams;
  public readonly probe: DepthProbe;
  public sprintStrength: number;
  public sunOnScreen: boolean;

  public constructor(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
  ) {
    this.renderer = renderer;
    this.scene = scene;
    this.camera = camera;
    this.params = structuredClone(POST_FX);
    this.composer = new EffectComposer(renderer, {
      frameBufferType: THREE.HalfFloatType,
      multisampling: 0,
    });
    this.composer.addPass(new RenderPass(scene, camera));
    this.probe = new DepthProbe(SCOPE.spotting.tries * SCOPE.spotting.points);
    this.composer.addPass(this.probe);
    this.heat = new HeatView(scene, camera, this.params.heat);
    this.composer.addPass(this.heat.pass);
    this.photoFocus = new PhotoFocusEffect();
    this.photoLook = new PhotoLookEffect();
    this.focusPass = new EffectPass(camera, this.photoFocus);
    this.lookPass = new EffectPass(camera, this.photoLook);
    this.focusPass.enabled = false;
    this.lookPass.enabled = false;
    this.composer.addPass(this.focusPass);
    this.composer.addPass(this.lookPass);
    this.bloom = new SunBloomEffect(this.params.bloom);
    this.sprint = new SprintEffect(this.params.sprint);
    this.toneMapping = new ToneMappingEffect({ mode: ToneMappingMode.NEUTRAL });
    this.grade = new ColorGradeEffect();
    this.blendFunctions = new Map();
    this.viewProjection = new THREE.Matrix4();
    this.frustum = new THREE.Frustum();
    this.sunSphere = new THREE.Sphere();
    this.dayBlend = new THREE.Vector3();
    this.godRays = null;
    this.sun = null;
    this.effectPass = null;
    this.isPhoto = false;
    this.indoors = false;
    this.sprintStrength = 0;
    this.sunOnScreen = false;

    this.rebuildEffectPass();
  }

  public set isIndoors(indoors: boolean) {
    this.indoors = indoors;
  }

  public get fovBoost(): number {
    return this.params.sprint.fovBoost * this.sprintStrength;
  }

  public get sceneTarget(): THREE.WebGLRenderTarget | null {
    return this.params.stages.enabled ? this.composer.inputBuffer : null;
  }

  public attachSun(sun: Sun): void {
    this.sun = sun;
    this.godRays = new SunGodRaysEffect(this.camera, sun, this.params.godRays);
    this.rebuildEffectPass();
  }

  public showHeat(bodies: readonly THREE.Object3D[] | null): void {
    this.heat.show(bodies);
    this.arrangePasses();
  }

  public showPhoto(
    look: PhotoLook,
    lens: PhotoLens,
    detail: PhotoDetail,
  ): void {
    this.isPhoto = true;
    const config = PHOTO.detail[detail];
    this.photoFocus.setFocus(lens.focusDistance, look.blur, config.blurSamples);
    this.photoLook.setLens(lens, this.camera);
    this.photoLook.setLook(look, config);
    this.focusPass.enabled = look.blur > 0;
    this.arrangePasses();
  }

  public hidePhoto(): void {
    this.isPhoto = false;
    this.focusPass.enabled = false;
    this.arrangePasses();
  }

  public drawPhotoLook(look: PhotoLook): void {
    this.photoLook.setLook(look, PHOTO.detail.full);
    this.renderLook();
  }

  public drawPhotoSheet(
    looks: readonly PhotoLook[],
    { columns, width, height }: PhotoSheetLayout,
  ): void {
    const { renderer } = this;
    const ratio = renderer.getPixelRatio();
    const full = renderer.getViewport(new THREE.Vector4());
    const rows = renderer.domElement.height;
    looks.forEach((look, index) => {
      const column = index % columns;
      const row = Math.floor(index / columns);
      renderer.setViewport(
        (column * width) / ratio,
        (rows - (row + 1) * height) / ratio,
        width / ratio,
        height / ratio,
      );
      this.photoLook.setLook(look, PHOTO.detail.preview);
      this.renderLook();
    });
    renderer.setViewport(full);
  }

  public warmUp(): void {
    const { composer, renderer, effectPass, heat, focusPass, lookPass } = this;
    const { inputBuffer, outputBuffer } = composer;
    const previous = renderer.getRenderTarget();
    if (effectPass && this.params.stages.enabled) {
      for (const isPhoto of [true, false]) {
        effectPass.renderToScreen = !isPhoto;
        for (const isSunShown of [false, true]) {
          this.switchEffects(isSunShown);
          effectPass.render(renderer, inputBuffer, outputBuffer, 0);
        }
      }
    }
    for (const pass of [heat.pass, focusPass, lookPass])
      pass.render(renderer, inputBuffer, outputBuffer, 0);
    renderer.setRenderTarget(previous);
    this.arrangePasses();
  }

  public render(delta: number): void {
    const isComposed = this.params.stages.enabled || this.heat.isOn;
    if (this.isPhoto || (isComposed && !this.indoors)) {
      if (this.heat.isOn) this.heat.render(this.renderer);
      this.composer.render(delta);
      return;
    }
    this.renderer.setRenderTarget(null);
    this.renderer.render(this.scene, this.camera);
  }

  public reset(): void {
    const { params } = this;
    params.exposure = POST_FX.exposure;
    Object.assign(params.stages, POST_FX.stages);
    Object.assign(params.bloom, POST_FX.bloom);
    Object.assign(params.godRays, POST_FX.godRays);
    Object.assign(params.sprint, POST_FX.sprint);
    const { exposure, saturation, contrast, ...grade } = POST_FX.grade;
    Object.assign(params.grade, grade);
    Object.assign(params.grade.exposure, exposure);
    Object.assign(params.grade.saturation, saturation);
    Object.assign(params.grade.contrast, contrast);
    const { midtone, ...heat } = POST_FX.heat;
    Object.assign(params.heat, heat);
    Object.assign(params.heat.midtone, midtone);
  }

  public update(
    delta: number,
    skyColor: THREE.Color,
    sprinting: boolean,
  ): void {
    const { stages } = this.params;
    this.updateSprint(delta, sprinting && stages.sprint);
    this.sunOnScreen = this.isSunOnScreen();
    this.switchEffects(this.sunOnScreen);
    this.applySettings();
    this.updateGrade(skyColor);
    this.heat.update(
      delta,
      PostFx.blendDay(this.params.heat.midtone, this.dayBlend),
      this.indoors ? null : this.sun,
    );
  }

  public resize(width: number, height: number): void {
    this.composer.setSize(width, height);
  }

  public destroy(): void {
    this.effectPass?.dispose();
    this.bloom.dispose();
    this.sprint.dispose();
    this.godRays?.dispose();
    this.toneMapping.dispose();
    this.grade.dispose();
    this.heat.destroy();
    this.probe.dispose();
    this.focusPass.dispose();
    this.lookPass.dispose();
    this.photoFocus.dispose();
    this.photoLook.dispose();
    this.composer.dispose();
  }

  private rebuildEffectPass(): void {
    if (this.effectPass) {
      this.composer.removePass(this.effectPass);
      this.effectPass.dispose();
    }
    const effects: Effect[] = [this.bloom, this.sprint];
    if (this.godRays) effects.push(this.godRays);
    effects.push(this.toneMapping, this.grade);
    for (const effect of effects) {
      if (!this.blendFunctions.has(effect)) {
        this.blendFunctions.set(effect, effect.blendMode.blendFunction);
      }
    }
    this.effectPass = new EffectPass(this.camera, ...effects);
    this.composer.addPass(
      this.effectPass,
      this.composer.passes.indexOf(this.lookPass),
    );
    this.arrangePasses();
  }

  private renderLook(): void {
    const { composer, lookPass, renderer } = this;
    const before = composer.passes.slice(0, composer.passes.indexOf(lookPass));
    const swaps = before.filter((pass) => pass.enabled && pass.needsSwap);
    const picture =
      swaps.length % 2 === 0 ? composer.inputBuffer : composer.outputBuffer;
    lookPass.render(renderer, picture, null);
  }

  private arrangePasses(): void {
    const { effectPass, lookPass, heat, isPhoto } = this;
    lookPass.enabled = isPhoto;
    lookPass.renderToScreen = true;
    this.focusPass.renderToScreen = false;
    heat.pass.renderToScreen = true;
    if (!effectPass) return;
    effectPass.enabled =
      !heat.isOn && (!isPhoto || (this.params.stages.enabled && !this.indoors));
    effectPass.renderToScreen = !isPhoto;
  }

  private switchEffects(isSunShown: boolean): void {
    const { stages } = this.params;
    this.bloom.active = isSunShown && stages.bloom;
    this.setEffectOn(this.bloom, this.bloom.active);
    if (this.godRays) {
      this.godRays.active = isSunShown && stages.godRays;
      this.setEffectOn(this.godRays, this.godRays.active);
    }
    this.setEffectOn(this.sprint, stages.sprint);
    this.setEffectOn(this.toneMapping, stages.toneMapping);
    this.setEffectOn(this.grade, stages.grade);
  }

  private setEffectOn(effect: Effect, on: boolean): void {
    const own = this.blendFunctions.get(effect) ?? BlendFunction.NORMAL;
    effect.blendMode.blendFunction = on ? own : BlendFunction.SKIP;
  }

  private applySettings(): void {
    const { bloom, godRays } = this.params;
    this.bloom.intensity = bloom.intensity;
    this.bloom.luminanceMaterial.threshold = bloom.threshold;
    this.bloom.luminanceMaterial.smoothing = bloom.smoothing;
    this.bloom.mipmapBlurPass.radius = bloom.radius;
    if (this.godRays) {
      this.godRays.blurPass.enabled = godRays.blur;
      if (this.godRays.resolution.scale !== godRays.resolutionScale) {
        this.godRays.resolution.scale = godRays.resolutionScale;
      }
      const sunMaterial = this.sun?.mesh.material;
      if (sunMaterial && sunMaterial.fog !== godRays.sunFog) {
        sunMaterial.fog = godRays.sunFog;
        sunMaterial.needsUpdate = true;
      }
      const uniforms = this.godRays.godRaysMaterial.uniforms;
      PostFx.setUniform(uniforms, 'density', godRays.density);
      PostFx.setUniform(uniforms, 'decay', godRays.decay);
      PostFx.setUniform(uniforms, 'weight', godRays.weight);
      PostFx.setUniform(uniforms, 'exposure', godRays.exposure);
      PostFx.setUniform(uniforms, 'clampMax', godRays.clampMax);
    }
  }

  private updateSprint(delta: number, sprinting: boolean): void {
    const target = sprinting ? 1 : 0;
    if (this.sprintStrength !== target) {
      this.sprintStrength +=
        (target - this.sprintStrength) *
        frameShare(this.params.sprint.smoothing, delta);
      if (Math.abs(this.sprintStrength - target) < PostFx.SPRINT_SNAP) {
        this.sprintStrength = target;
      }
    }
    this.sprint.apply(this.isPhoto ? 0 : this.sprintStrength);
  }

  private isSunOnScreen(): boolean {
    const mesh = this.sun?.mesh;
    if (!mesh?.visible) return false;
    const camera = this.camera;
    this.viewProjection.multiplyMatrices(
      camera.projectionMatrix,
      camera.matrixWorldInverse,
    );
    this.frustum.setFromProjectionMatrix(this.viewProjection);
    mesh.updateWorldMatrix(true, false);
    this.sunSphere.center.setFromMatrixPosition(mesh.matrixWorld);
    this.sunSphere.radius =
      mesh.geometry.parameters.radius * mesh.scale.x * PostFx.SUN_GLOW_MARGIN;
    return this.frustum.intersectsSphere(this.sunSphere);
  }

  private updateGrade(skyColor: THREE.Color): void {
    const { params, sun } = this;
    const grade = params.grade;
    const sunHeight = sun?.direction.y ?? 1;
    const day = THREE.MathUtils.smoothstep(sunHeight, 0.15, 0.55);
    const night = 1 - THREE.MathUtils.smoothstep(sunHeight, -0.12, 0.08);
    const golden = Math.max(0, 1 - day - night);
    const blend = this.dayBlend.set(day, golden, night);

    this.renderer.toneMappingExposure =
      params.exposure * PostFx.blendDay(grade.exposure, blend);
    this.grade.setLook(
      grade.split,
      PostFx.blendDay(grade.saturation, blend),
      PostFx.blendDay(grade.contrast, blend),
      grade.vignette,
    );
    if (sun) {
      this.grade.setTints(
        skyColor,
        sun.glowColor,
        grade.shadowTintStrength,
        grade.highlightTintStrength,
      );
    }
  }

  private static blendDay(values: DayBlend, shares: THREE.Vector3): number {
    return (
      values.day * shares.x + values.golden * shares.y + values.night * shares.z
    );
  }

  private static setUniform(
    uniforms: Record<string, THREE.IUniform>,
    name: string,
    value: number,
  ): void {
    const uniform = uniforms[name];
    if (uniform) uniform.value = value;
  }
}
