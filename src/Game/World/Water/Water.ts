import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BLOOD_MOON } from '../../../Config/bloodMoon';
import { DAY_NIGHT } from '../../../Config/dayNight';
import { TERRAIN } from '../../../Config/terrain';
import { WATER } from '../../../Config/water';
import flatLight from '../../../Shaders/Chunks/flatLight.glsl';
import begin from '../../../Shaders/Patches/Water/begin.glsl';
import beginNormal from '../../../Shaders/Patches/Water/beginNormal.glsl';
import color from '../../../Shaders/Patches/Water/color.glsl';
import fragmentPars from '../../../Shaders/Patches/Water/fragmentPars.glsl';
import lights from '../../../Shaders/Patches/Water/lights.glsl';
import output from '../../../Shaders/Patches/Water/output.glsl';
import vertexPars from '../../../Shaders/Patches/Water/vertexPars.glsl';
import worldPosition from '../../../Shaders/Patches/Water/worldPosition.glsl';
import type { SeasonWaterConfig } from '../../../Types/seasons';
import type {
  WaterGlitterParams,
  WaterSetup,
  WaterUpdate,
} from '../../../Types/water';
import { LIGHTS } from '../../Utils/shaderPatch';
import { frameShare } from '../../Utils/smoothing';
import FluidVeil from '../FluidVeil';
import ToonRipples from './ToonRipples';
import WaterFoam from './WaterFoam';
import Waterline from './Waterline';
import WaterReflection from './WaterReflection';
import WaterSpray from './WaterSpray';

export default class Water {
  private static readonly CACHE_KEY = 'water';

  private readonly snapStep: number;
  private readonly forwardBias: number;
  private readonly forwardOffset: THREE.Vector2;
  private readonly cameraForward: THREE.Vector3;
  private readonly sunColor: THREE.Color;
  private readonly moonColor: THREE.Color;
  private readonly bloodGlitterColor: THREE.Color;
  private reflectionStrength: number; // configured mirror strength, before a blood moon dims it
  private readonly middayLuminance: number; // linear luminance of the midday fog colour, full veil light

  public readonly reflection: WaterReflection;
  public readonly toonRipples: ToonRipples;
  public readonly waterline: Waterline;
  public readonly spray: WaterSpray;
  public readonly foam: WaterFoam;
  public readonly veil: FluidVeil;
  public readonly uniforms: Record<string, THREE.IUniform>;
  public readonly glitter: WaterGlitterParams;
  public readonly material: THREE.MeshLambertMaterial;
  public readonly mesh: THREE.Mesh;

  public constructor(setup: WaterSetup) {
    const { detail } = WATER;
    this.snapStep = detail.size / detail.segments;
    this.forwardBias = Math.min(detail.forwardBias, detail.fadeStart * 0.75);
    this.forwardOffset = new THREE.Vector2();
    this.cameraForward = new THREE.Vector3();
    this.sunColor = new THREE.Color();
    this.moonColor = new THREE.Color();
    this.bloodGlitterColor = new THREE.Color(BLOOD_MOON.water.glitterColor);
    this.reflectionStrength = 0;
    this.glitter = { intensity: 0, moonIntensity: 0 };
    this.reflection = new WaterReflection(setup.reflection);
    this.toonRipples = new ToonRipples({
      scene: setup.reflection.scene,
      noise: setup.noise,
    });
    this.spray = new WaterSpray();
    this.foam = new WaterFoam({
      noise: setup.foamNoise,
      web: setup.foamWeb,
      spray: this.spray,
    });
    this.waterline = new Waterline(this.foam.uniforms.uFoamColor);
    this.middayLuminance = Water.luminance(
      new THREE.Color(DAY_NIGHT.presets.day.fogColor),
    );
    this.veil = new FluidVeil(
      WATER.underwater.tint,
      WATER.colorDeep,
      WATER.underwater.veil,
    );
    this.uniforms = this.createUniforms(setup);
    this.applyDefaults();
    this.material = this.createMaterial({}, true);
    this.mesh = this.createMesh();
  }

  public createMaterial(
    own: Record<string, THREE.IUniform>,
    isSea: boolean,
  ): THREE.MeshLambertMaterial {
    const material = new THREE.MeshLambertMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.FrontSide,
    });
    if (isSea) material.defines = { SEA: '' };
    material.onBeforeCompile = (shader): void => {
      Object.assign(shader.uniforms, this.uniforms, own);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>\n${vertexPars}`)
        .replace('#include <beginnormal_vertex>', beginNormal)
        .replace('#include <begin_vertex>', begin)
        .replace(
          '#include <worldpos_vertex>',
          `#include <worldpos_vertex>\n${worldPosition}`,
        );
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\n${fragmentPars}`)
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>\n${color}`,
        )
        .replace(
          '#include <lights_pars_begin>',
          `#include <lights_pars_begin>\n${flatLight}`,
        )
        .replace(LIGHTS, lights)
        .replace('#include <opaque_fragment>', output);
    };
    material.customProgramCacheKey = (): string => Water.CACHE_KEY;
    return material;
  }

  public prepareRender(
    renderer: THREE.WebGLRenderer,
    camera: THREE.PerspectiveCamera,
    isFrozen: boolean,
  ): void {
    if (!isFrozen) this.toonRipples.render(renderer);
    if (this.mesh.visible) this.reflection.render(renderer, camera);
  }

  public setRain(intensity: number): void {
    this.set('uSplashesRatio', intensity);
  }

  public setIce(intensity: number): void {
    this.set('uIceRatio', intensity);
  }

  public applySeason(water: SeasonWaterConfig): void {
    this.color('uWaterColor', water.surfaceColor);
    this.set('uWaterOpacity', water.opacity);
  }

  public applyDefaults(): void {
    const { detail, surface, reflection, normals, glitter, ripples } = WATER;
    const { splashes, ice } = WATER;
    this.toonRipples.applyDefaults();
    this.waterline.applyDefaults();
    this.color('uWaterColor', WATER.color);
    this.set('uWaterOpacity', WATER.opacity);
    this.color('uWaterColorDeep', WATER.colorDeep);
    this.set('uWaterOpacityDeep', WATER.opacityDeep);
    this.set('uColorDepthMax', WATER.colorDepthMax);

    this.set('uDetailAmplitude', detail.amplitude);
    this.set('uDetailScale', detail.noiseScale);
    this.set('uDetailSpeed', detail.speed);
    this.set('uDetailFadeStart', detail.fadeStart);
    this.set('uDetailFadeEnd', detail.fadeEnd);

    this.set('uSurfaceRatio', surface.ratio);
    this.set('uSurfaceScale', surface.scale);
    this.set('uSurfaceSpeed', surface.speed);
    this.set('uSurfaceThreshold', surface.threshold);
    this.set('uSurfaceWidth', surface.width);
    this.set('uSurfaceOpacity', surface.opacity);
    this.color('uSurfaceColor', surface.color);

    (this.uniforms.uNormalParams?.value as THREE.Vector3).set(
      normals.scale,
      normals.speed,
      normals.strength,
    );
    this.reflectionStrength = reflection.strength;
    (this.uniforms.uReflectionParams?.value as THREE.Vector4).set(
      reflection.strength,
      reflection.fresnelPower,
      reflection.fresnelMin,
      reflection.distortion,
    );
    this.set('uReflectionShoreFade', reflection.shoreFade);
    (this.uniforms.uGlitterParams?.value as THREE.Vector4).set(
      0,
      glitter.softness,
      glitter.pathLength,
      glitter.pathWidth,
    );
    this.glitter.intensity = glitter.intensity;
    this.glitter.moonIntensity = glitter.moonIntensity;
    this.sunColor.setHex(glitter.sunColor);
    this.moonColor.setHex(glitter.moonColor);

    this.set('uRipplesRatio', ripples.ratio);
    this.set('uNoiseScale1', ripples.noiseScale1);
    this.set('uNoiseScale2', ripples.noiseScale2);
    this.set('uNoiseSpeed1', ripples.noiseSpeed1);
    this.set('uNoiseSpeed2', ripples.noiseSpeed2);
    this.set('uNoiseMix1', ripples.noiseMix1);
    this.set('uNoiseMix2', ripples.noiseMix2);
    this.set('uNoiseDepthInfluence', ripples.noiseDepthInfluence);
    this.set('uRippleFrequency', ripples.frequency);
    this.set('uRippleInnerEdge', ripples.innerEdge);
    this.set('uRippleOuterEdge', ripples.outerEdge);
    this.set('uBreakupMin', ripples.breakupMin);
    this.set('uBreakupMax', ripples.breakupMax);
    this.set('uWaterDepthFade', ripples.depthFade);
    this.set('uRippleOpacity', ripples.opacity);
    this.set('uShoreMaskThreshold', ripples.shoreMaskThreshold);
    this.set('uDiscardThreshold', ripples.discardThreshold);
    (this.uniforms.uContactShore?.value as THREE.Vector2).set(
      ripples.contactPart,
      ripples.contactLag,
    );

    this.set('uSplashesNoiseFrequency', splashes.noiseFrequency);
    this.set('uSplashesTimeFrequency', splashes.timeFrequency);
    this.set('uSplashesEdgeAttenuationLow', splashes.edgeAttenuationLow);
    this.set('uSplashesEdgeAttenuationHigh', splashes.edgeAttenuationHigh);
    this.set('uSplashesThickness', splashes.thickness);

    this.color('uIceColor', ice.color);
    this.color('uIceRimColor', ice.rimColor);
    (this.uniforms.uIceShape?.value as THREE.Vector4).set(
      ice.cellSize,
      ice.shelfDepth,
      ice.floeReach,
      ice.density,
    );
    (this.uniforms.uIceShade?.value as THREE.Vector2).set(
      ice.rimWidth,
      ice.mottle,
    );
  }

  public viewFrom(eye: THREE.Vector3, floor: number, delta: number): void {
    const depth = floor < WATER.level ? WATER.level - eye.y : 0;
    this.veil.update(depth, delta);
  }

  public followFocus(
    focus: THREE.Vector3,
    camera: THREE.Camera,
    delta: number,
  ): void {
    camera.getWorldDirection(this.cameraForward);
    const length = Math.hypot(this.cameraForward.x, this.cameraForward.z);
    const scale = length > 1e-4 ? this.forwardBias / length : 0;
    const share = frameShare(WATER.detail.forwardBiasSmoothing, delta);
    const offset = this.forwardOffset;
    offset.x += (this.cameraForward.x * scale - offset.x) * share;
    offset.y += (this.cameraForward.z * scale - offset.y) * share;
    const step = this.snapStep;
    this.mesh.position.x = Math.round((focus.x + offset.x) / step) * step;
    this.mesh.position.z = Math.round((focus.z + offset.y) / step) * step;
  }

  public update(input: WaterUpdate): void {
    this.followFocus(input.focus, input.camera, input.delta);
    this.updateGlitter(input);
    this.toonRipples.update(input.focus, input.delta);
    this.waterline.update(input.delta);
    this.spray.update(input.delta);
    this.foam.follow(this.mesh.position, this.cameraForward);
    this.foam.update(input.delta, input.day);
    this.veil.daylight = this.daylight(input.fogColor);
  }

  public destroy(): void {
    this.veil.destroy();
    this.reflection.destroy();
    this.toonRipples.destroy();
    this.foam.destroy();
    this.spray.destroy();
    this.mesh.geometry.dispose();
    this.material.dispose();
    this.mesh.removeFromParent();
  }

  private createUniforms(setup: WaterSetup): Record<string, THREE.IUniform> {
    const size = setup.heightSize;
    const segments = size - 1;
    const scale = segments / (TERRAIN.width * size);
    return {
      ...setup.sea,
      uSeaMap: { value: setup.seaMap },
      uHeightMap: { value: setup.heights },
      uHeightSize: { value: size },
      uHeightUv: {
        value: new THREE.Vector2(
          scale,
          TERRAIN.width * 0.5 * scale + 0.5 / size,
        ),
      },
      uHeightCentre: { value: new THREE.Vector2() },
      uPerlinNoise: { value: setup.noise },
      uWaterLevel: { value: WATER.level },
      uSeaFloor: { value: WATER.seaFloor },
      uWaterTime: setup.time,
      uWaterColor: { value: new THREE.Color() },
      uWaterOpacity: { value: 0 },
      uWaterColorDeep: { value: new THREE.Color() },
      uWaterOpacityDeep: { value: 0 },
      uColorDepthMax: { value: 0 },
      uDetailAmplitude: { value: 0 },
      uDetailScale: { value: 0 },
      uDetailSpeed: { value: 0 },
      uDetailFadeStart: { value: 0 },
      uDetailFadeEnd: { value: 0 },
      uSurfaceRatio: { value: 0 },
      uSurfaceScale: { value: 0 },
      uSurfaceSpeed: { value: 0 },
      uSurfaceThreshold: { value: 0 },
      uSurfaceWidth: { value: 0 },
      uSurfaceOpacity: { value: 0 },
      uSurfaceColor: { value: new THREE.Color() },
      uNormalParams: { value: new THREE.Vector3() },
      uReflectionMap: { value: this.reflection.renderTarget.texture },
      uReflectionMatrix: { value: this.reflection.textureMatrix },
      uReflectionValid: this.reflection.valid,
      uReflectionSize: { value: this.reflection.size },
      uReflectionParams: { value: new THREE.Vector4() },
      uReflectionShoreFade: { value: 0 },
      uReflectionSkyColor: { value: setup.skyColor },
      uReflectionHorizonColor: { value: setup.horizonColor },
      uGlitterDirection: { value: new THREE.Vector3(0, 1, 0) },
      uGlitterColor: { value: new THREE.Color() },
      uGlitterParams: { value: new THREE.Vector4() },
      uRipplesRatio: { value: 0 },
      uNoiseScale1: { value: 0 },
      uNoiseScale2: { value: 0 },
      uNoiseSpeed1: { value: 0 },
      uNoiseSpeed2: { value: 0 },
      uNoiseMix1: { value: 0 },
      uNoiseMix2: { value: 0 },
      uNoiseDepthInfluence: { value: 0 },
      uRippleFrequency: { value: 0 },
      uRippleInnerEdge: { value: 0 },
      uRippleOuterEdge: { value: 0 },
      uBreakupMin: { value: 0 },
      uBreakupMax: { value: 0 },
      uWaterDepthFade: { value: 0 },
      uRippleOpacity: { value: 0 },
      uShoreMaskThreshold: { value: 0 },
      uDiscardThreshold: { value: 0 },
      uContactField: this.toonRipples.field,
      uContactRegion: { value: this.toonRipples.region },
      uContactShore: { value: new THREE.Vector2() },
      uSplashesRatio: { value: 0 },
      uSplashesNoiseFrequency: { value: 0 },
      uSplashesTimeFrequency: { value: 0 },
      uSplashesEdgeAttenuationLow: { value: 0 },
      uSplashesEdgeAttenuationHigh: { value: 0 },
      uSplashesThickness: { value: 0 },
      uIceRatio: { value: 0 },
      uIceColor: { value: new THREE.Color() },
      uIceShape: { value: new THREE.Vector4() },
      uIceRimColor: { value: new THREE.Color() },
      uIceShade: { value: new THREE.Vector2() },
    };
  }

  private createMesh(): THREE.Mesh {
    const mesh = new THREE.Mesh(Water.createGeometry(), this.material);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.y = WATER.level;
    mesh.receiveShadow = false;
    mesh.castShadow = false;
    return mesh;
  }

  private updateGlitter(input: WaterUpdate): void {
    const blood = BLOOD_MOON.water;
    (this.uniforms.uReflectionParams?.value as THREE.Vector4).x =
      this.reflectionStrength * (input.bloodMoon ? blood.reflection : 1);
    const moonIntensity =
      this.glitter.moonIntensity *
      (input.bloodMoon ? blood.glitterIntensity : 1);
    const { riseStart, riseEnd } = WATER.glitter;
    const { smoothstep } = THREE.MathUtils;
    const sunUp = smoothstep(input.sunDirection.y, riseStart, riseEnd);
    const moonUp =
      smoothstep(input.moonDirection.y, riseStart, riseEnd) *
      input.moonOpacity *
      (1 - sunUp);
    const total = sunUp + moonUp;
    (this.uniforms.uGlitterParams?.value as THREE.Vector4).x =
      (this.glitter.intensity * sunUp + moonIntensity * moonUp) *
      (1 - THREE.MathUtils.clamp(input.rain, 0, 1));
    if (total <= 0) return;
    const sunShare = sunUp / total;
    (this.uniforms.uGlitterDirection?.value as THREE.Vector3)
      .copy(input.moonDirection)
      .lerp(input.sunDirection, sunShare)
      .normalize();
    (this.uniforms.uGlitterColor?.value as THREE.Color)
      .copy(input.bloodMoon ? this.bloodGlitterColor : this.moonColor)
      .lerp(this.sunColor, sunShare);
  }

  private set(name: string, value: number): void {
    const uniform = this.uniforms[name];
    if (uniform) uniform.value = value;
  }

  private color(name: string, hex: number): void {
    (this.uniforms[name]?.value as THREE.Color).setHex(hex);
  }

  private daylight(fogColor: THREE.Color): number {
    const share = Water.luminance(fogColor) / this.middayLuminance;
    return THREE.MathUtils.clamp(share, WATER.underwater.nightLight, 1);
  }

  private static luminance(color: THREE.Color): number {
    return 0.2126 * color.r + 0.7152 * color.g + 0.0722 * color.b;
  }

  private static createGeometry(): THREE.BufferGeometry {
    const { size, segments } = WATER.detail;
    const full = TERRAIN.width;
    const band = (full - size) / 2;
    const offset = (size + band) / 2;
    const parts = [
      new THREE.PlaneGeometry(size, size, segments, segments),
      new THREE.PlaneGeometry(band, full).translate(-offset, 0, 0),
      new THREE.PlaneGeometry(band, full).translate(offset, 0, 0),
      new THREE.PlaneGeometry(size, band).translate(0, offset, 0),
      new THREE.PlaneGeometry(size, band).translate(0, -offset, 0),
    ];
    const merged = mergeGeometries(parts, false);
    for (const part of parts) part.dispose();
    return merged;
  }
}
