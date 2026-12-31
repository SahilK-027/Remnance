import * as THREE from 'three';
import { SNOW_COVER } from '../../../Config/trails';
import { WATER } from '../../../Config/water';
import beginNormal from '../../../Shaders/Patches/SnowCover/beginNormal.glsl';
import color from '../../../Shaders/Patches/SnowCover/color.glsl';
import fragmentPars from '../../../Shaders/Patches/SnowCover/fragmentPars.glsl';
import normal from '../../../Shaders/Patches/SnowCover/normal.glsl';
import sparkle from '../../../Shaders/Patches/SnowCover/sparkle.glsl';
import vertexPars from '../../../Shaders/Patches/SnowCover/vertexPars.glsl';
import vertex from '../../../Shaders/Patches/Trail/vertex.glsl';
import type { SnowCoverSetup } from '../../../Types/trails';
import SnowField from './SnowField';
import TrailPatch from './TrailPatch';

export default class SnowCover {
  private static readonly EDGE_FADE_START = 0.78; // share of half the patch where the edge fade starts
  private static readonly HIDDEN_BELOW = 0.01; // opacity
  private static readonly BIAS_HEADROOM = 0.6; // share of the edge fade start the forward bias may use
  private static readonly LYING_CLEARANCE = 0.02; // on top of the snow, less where it is thinner

  private readonly heightField: SnowCoverSetup['heightField'];
  private readonly field: SnowField;
  private readonly forwardBias: number;
  private readonly forwardOffset: THREE.Vector2;
  private readonly viewForward: THREE.Vector3;
  private targetOpacity: number;

  public readonly uniforms: Record<string, THREE.IUniform>;
  public readonly material: THREE.MeshLambertMaterial;
  public readonly trail: TrailPatch;
  public enabled: boolean;
  public opacity: number;

  public constructor(setup: SnowCoverSetup) {
    this.heightField = setup.heightField;
    this.field = new SnowField(setup);
    this.forwardBias = Math.min(
      SNOW_COVER.forwardBias,
      SNOW_COVER.patchSize *
        0.5 *
        SnowCover.EDGE_FADE_START *
        SnowCover.BIAS_HEADROOM,
    );
    this.forwardOffset = new THREE.Vector2();
    this.viewForward = new THREE.Vector3();
    this.targetOpacity = 0;
    this.enabled = false;
    this.opacity = 0;
    this.uniforms = SnowCover.createUniforms(setup);
    this.material = this.createMaterial();
    this.trail = new TrailPatch({
      config: SNOW_COVER,
      material: this.material,
      uniforms: this.uniforms,
      accepts: (x, z) =>
        this.heightField.getHeight(x, z) >=
        WATER.level + SNOW_COVER.minPrintAboveWater,
    });
    this.applyDefaults();
  }

  public get mesh(): THREE.Mesh {
    return this.trail.mesh;
  }

  public get canPrint(): boolean {
    return this.enabled && this.opacity >= SNOW_COVER.minPrintOpacity;
  }

  public coverAt(x: number, z: number): number {
    if (!this.enabled || this.opacity <= SnowCover.HIDDEN_BELOW) return 0;
    return this.field.coverAt(x, z) * this.opacity;
  }

  public liftAt(x: number, z: number): number {
    if (this.opacity <= 0) return 0;
    const depth = this.field.depthAt(x, z);
    return (depth + Math.min(depth, SnowCover.LYING_CLEARANCE)) * this.opacity;
  }

  public addPaw(
    x: number,
    z: number,
    heading: number,
    length: number,
    width: number,
    gait: number,
    depth: number,
  ): void {
    if (this.canPrint)
      this.trail.addPaw(x, z, heading, length, width, gait, depth);
  }

  public addHoof(
    x: number,
    z: number,
    heading: number,
    length: number,
    width: number,
    depth: number,
  ): void {
    if (this.canPrint) this.trail.addHoof(x, z, heading, length, width, depth);
  }

  public enable(): void {
    this.enabled = true;
    this.targetOpacity = 1;
    this.trail.forgetStep();
  }

  public disable(): void {
    this.enabled = false;
    this.targetOpacity = 0;
  }

  public applyDefaults(): void {
    const config = SNOW_COVER;
    this.set('uBaseThickness', config.baseThickness);
    this.set('uNoiseScale', config.noiseScale);
    this.set('uNoiseAmplitude', config.noiseAmplitude);
    (this.uniforms.uSnowMask?.value as THREE.Vector2).set(
      config.coverageScale,
      config.coverageThreshold,
    );
    this.set('uMaxSlope', config.maxSlope);
    this.set('uMaxHeight', config.maxHeight);
    this.set('uGeoPrintMix', config.geometryPrintMix);
    this.set('uBumpStrength', config.bumpStrength);
    this.set('uTrailDarkness', config.trailDarkness);
    (this.uniforms.uTrailTint?.value as THREE.Color).setHex(config.trailTint);
    (this.uniforms.uSnowColor?.value as THREE.Color).setHex(config.color);
    this.set('uSparkle', config.sparkle);
    this.set('uSnowMapTiling', config.textureTiling);
    this.set('uSnowNormalStrength', config.textureNormalStrength);
    this.set('uSnowAoStrength', config.textureAoStrength);
    this.set('uFootDepth', config.footprintDepth);
    this.set('uRimHeight', config.rimHeight);
    this.set('uNormalPush', config.normalStrength);
    this.set('uDebugPatch', 0);
    this.trail.applyDefaults();
  }

  public viewFrom(
    position: THREE.Vector3,
    camera: THREE.Camera,
    delta: number,
  ): void {
    this.updateForwardBias(camera, delta);
    this.trail.follow(
      position.x + this.forwardOffset.x,
      position.z + this.forwardOffset.y,
    );
  }

  public update(
    position: THREE.Vector3,
    camera: THREE.Camera,
    walking: boolean,
    delta: number,
  ): void {
    this.updateOpacity(delta);
    const debug = (this.uniforms.uDebugPatch?.value as number) > 0.5;
    const visible = this.opacity > SnowCover.HIDDEN_BELOW || debug;
    this.trail.setVisible(visible);
    if (!visible) return;
    this.viewFrom(position, camera, delta);
    this.trail.fade(delta);
    if (walking && this.canPrint) this.trail.walk(position.x, position.z);
  }

  public destroy(): void {
    this.trail.destroy();
    this.material.dispose();
  }

  private updateOpacity(delta: number): void {
    if (Math.abs(this.opacity - this.targetOpacity) <= 0.001) return;
    const direction = this.targetOpacity > this.opacity ? 1 : -1;
    this.opacity = THREE.MathUtils.clamp(
      this.opacity + direction * SNOW_COVER.fadeSpeed * delta,
      0,
      1,
    );
    this.set('uSnowOpacity', this.opacity);
    if (this.opacity <= 0 && this.trail.isActive) this.trail.clear();
  }

  private updateForwardBias(camera: THREE.Camera, delta: number): void {
    let targetX = 0;
    let targetZ = 0;
    if (this.forwardBias > 0) {
      camera.getWorldDirection(this.viewForward);
      const length = Math.hypot(this.viewForward.x, this.viewForward.z);
      if (length > 1e-4) {
        targetX = (this.viewForward.x / length) * this.forwardBias;
        targetZ = (this.viewForward.z / length) * this.forwardBias;
      }
    }
    const ease = 1 - (1 - SNOW_COVER.forwardBiasEase) ** (delta * 60);
    this.forwardOffset.x += (targetX - this.forwardOffset.x) * ease;
    this.forwardOffset.y += (targetZ - this.forwardOffset.y) * ease;
  }

  private createMaterial(): THREE.MeshLambertMaterial {
    const snowColor = new THREE.Color(SNOW_COVER.color);
    const material = new THREE.MeshLambertMaterial({
      emissive: snowColor.multiplyScalar(SNOW_COVER.emissiveLift),
      transparent: true,
      depthWrite: true,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
    });
    material.onBeforeCompile = (shader): void => {
      Object.assign(shader.uniforms, this.uniforms);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>\n${vertexPars}`)
        .replace('#include <beginnormal_vertex>', beginNormal)
        .replace('#include <begin_vertex>', vertex);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\n${fragmentPars}`)
        .replace('#include <color_fragment>', color)
        .replace('#include <emissivemap_fragment>', sparkle)
        .replace('#include <normal_fragment_begin>', normal);
    };
    material.customProgramCacheKey = (): string => 'snowCover';
    return material;
  }

  private set(name: string, value: number): void {
    const uniform = this.uniforms[name];
    if (uniform) uniform.value = value;
  }

  private static createUniforms(
    setup: SnowCoverSetup,
  ): Record<string, THREE.IUniform> {
    for (const texture of [setup.albedo, setup.normal, setup.ao]) {
      texture.wrapS = THREE.RepeatWrapping;
      texture.wrapT = THREE.RepeatWrapping;
    }
    return {
      ...setup.floors,
      uBakedHeightMap: { value: setup.heights },
      uBakedHeightSize: { value: setup.heightSize },
      uTerrainSize: { value: setup.terrainSize },
      uPerlinNoise: { value: setup.noise },
      uSnowMap: { value: setup.albedo },
      uSnowNormalMap: { value: setup.normal },
      uSnowAoMap: { value: setup.ao },
      uSnowOpacity: { value: 0 },
      uBaseThickness: { value: 0 },
      uNoiseScale: { value: 0 },
      uNoiseAmplitude: { value: 0 },
      uSnowMask: setup.snowMask,
      uMaxSlope: { value: 0 },
      uMaxHeight: { value: 0 },
      uGeoPrintMix: { value: 0 },
      uBumpStrength: { value: 0 },
      uTrailDarkness: { value: 0 },
      uTrailTint: { value: new THREE.Color() },
      uSnowColor: { value: new THREE.Color() },
      uSparkle: { value: 0 },
      uSnowMapTiling: { value: 0 },
      uSnowNormalStrength: { value: 0 },
      uSnowAoStrength: { value: 0 },
    };
  }
}
