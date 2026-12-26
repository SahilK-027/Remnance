import * as THREE from 'three';
import { FOG } from '../../Config/fog';
import { LIGHTING } from '../../Config/lighting';
import shadowEdgeFade from '../../Shaders/Chunks/shadowEdgeFade.glsl';
import type { DayPreset } from '../../Types/dayNight';
import type { LightingParams, Offset } from '../../Types/lighting';

export default class Lighting {
  private static readonly PLAIN_RETURN =
    'return mix( 1.0, shadow, shadowIntensity );';
  private static readonly FADED_RETURN =
    'return mix( 1.0, shadow, shadowIntensity * shadowEdgeFade( shadowCoord.xy ) );';

  private readonly scene: THREE.Scene;
  private readonly groundTint: THREE.Color;
  private readonly key: THREE.DirectionalLight;
  private readonly fill: THREE.DirectionalLight;
  private readonly back: THREE.DirectionalLight;
  private readonly hemisphere: THREE.HemisphereLight;

  public readonly params: LightingParams;
  public readonly keyDirection: THREE.Vector3;

  public constructor(scene: THREE.Scene) {
    Lighting.installShadowFade();
    this.scene = scene;
    this.groundTint = new THREE.Color(LIGHTING.hemisphere.groundTint);
    this.key = new THREE.DirectionalLight();
    this.fill = new THREE.DirectionalLight();
    this.back = new THREE.DirectionalLight();
    this.hemisphere = new THREE.HemisphereLight();
    this.params = Lighting.defaultParams();
    this.keyDirection = new THREE.Vector3(0, 1, 0);

    this.setShadow();
    this.addToScene();
    this.applyParams();
  }

  public set isEnabled(enabled: boolean) {
    for (const light of [this.key, this.fill, this.back, this.hemisphere])
      light.visible = enabled;
  }

  public setEnvironment(environment: THREE.CubeTexture): void {
    this.scene.environment = environment;
  }

  public applyParams(): void {
    const { shadow } = this.params;
    const keyShadow = this.key.shadow;
    keyShadow.bias = shadow.bias;
    keyShadow.normalBias = shadow.normalBias;
    keyShadow.radius = shadow.radius;
    const camera = keyShadow.camera;
    camera.left = -shadow.size;
    camera.right = shadow.size;
    camera.top = shadow.size;
    camera.bottom = -shadow.size;
    camera.updateProjectionMatrix();
  }

  public resetParams(): void {
    const defaults = Lighting.defaultParams();
    Object.assign(this.params.shadow, defaults.shadow);
    Object.assign(this.params.key, defaults.key);
    this.applyParams();
  }

  public applyDayNight(current: DayPreset, interior: number): void {
    const { keyLightMul, fillLightMul } = FOG.interior;
    this.key.color.copy(current.keyLightColor);
    this.key.intensity =
      current.keyLightIntensity * (1 + (keyLightMul - 1) * interior);
    this.fill.color.copy(current.fillLightColor);
    this.fill.intensity =
      current.fillLightIntensity * (1 + (fillLightMul - 1) * interior);
    this.back.color.copy(current.backLightColor);
    this.back.intensity = current.backLightIntensity;
    this.scene.environmentIntensity = current.environmentIntensity;
    this.key.shadow.intensity = this.shadowStrength(current);
  }

  public aimShadow(): THREE.Frustum {
    const { shadow } = this.key;
    this.key.updateMatrixWorld();
    shadow.updateMatrices(this.key);
    return shadow.getFrustum();
  }

  public update(target: THREE.Vector3, hour: number): void {
    this.orbitKey(target, hour);
    this.moveSide(this.fill, target, LIGHTING.fill.offset);
    this.moveSide(this.back, target, LIGHTING.back.offset);
    this.updateHemisphere();
  }

  public destroy(): void {
    for (const light of [this.key, this.fill, this.back]) {
      this.scene.remove(light, light.target);
      light.dispose();
    }
    this.scene.remove(this.hemisphere);
    this.hemisphere.dispose();
    this.scene.environment = null;
  }

  private setShadow(): void {
    const { key } = LIGHTING;
    const shadow = this.key.shadow;

    this.key.castShadow = true;
    shadow.mapSize.set(key.shadowMapSize, key.shadowMapSize);
    shadow.camera.near = key.shadowCameraNear;
    shadow.camera.far = key.shadowCameraFar;
  }

  private static installShadowFade(): void {
    const chunk = THREE.ShaderChunk.shadowmap_pars_fragment;
    if (chunk.includes('shadowEdgeFade')) return;

    const pointShadowStart = chunk.indexOf('float getPointShadow');
    const sunShadows = chunk.slice(0, pointShadowStart);
    const pointShadows = chunk.slice(pointShadowStart);
    if (pointShadowStart < 0 || !sunShadows.includes(Lighting.PLAIN_RETURN))
      throw new Error('Shadow edge fade: three.js shadow chunk changed');

    const fadedSunShadows = sunShadows.replaceAll(
      Lighting.PLAIN_RETURN,
      Lighting.FADED_RETURN,
    );
    THREE.ShaderChunk.shadowmap_pars_fragment = `${shadowEdgeFade}\n${fadedSunShadows}${pointShadows}`;
  }

  private addToScene(): void {
    for (const light of [this.key, this.fill, this.back, this.hemisphere]) {
      light.layers.enableAll();
    }
    for (const light of [this.key, this.fill, this.back]) {
      this.scene.add(light, light.target);
    }
    this.scene.add(this.hemisphere);
  }

  private shadowStrength(current: DayPreset): number {
    const key = current.keyLightIntensity;
    if (key <= 0) return 1;
    const lit = key + current.fillLightIntensity;
    return THREE.MathUtils.clamp(
      ((1 - this.params.shadow.floor) * lit) / key,
      LIGHTING.key.shadowStrengthMin,
      1,
    );
  }

  private orbitKey(target: THREE.Vector3, hour: number): void {
    const { orbitRadius, orbitHeight } = this.params.key;
    const angle = -(hour / 24) * Math.PI * 2;
    this.key.position.set(
      target.x + Math.sin(angle) * orbitRadius,
      target.y + orbitHeight,
      target.z + Math.cos(angle) * orbitRadius,
    );
    this.key.target.position.copy(target);
    this.key.target.updateMatrixWorld();
    this.keyDirection.subVectors(this.key.position, target).normalize();
  }

  private moveSide(
    light: THREE.DirectionalLight,
    target: THREE.Vector3,
    offset: Offset,
  ): void {
    light.position.set(
      target.x + offset.x,
      target.y + offset.y,
      target.z + offset.z,
    );
    light.target.position.copy(target);
    light.target.updateMatrixWorld();
  }

  private updateHemisphere(): void {
    this.hemisphere.color.copy(this.fill.color);
    this.hemisphere.groundColor.copy(this.fill.color).multiply(this.groundTint);
    const { intensityOfFill, intensityOfKey } = LIGHTING.hemisphere;
    this.hemisphere.intensity =
      this.fill.intensity * intensityOfFill +
      this.key.intensity * intensityOfKey;
  }

  private static defaultParams(): LightingParams {
    const { key } = LIGHTING;
    return {
      key: { orbitRadius: key.orbitRadius, orbitHeight: key.orbitHeight },
      shadow: {
        bias: key.shadowBias,
        normalBias: key.shadowNormalBias,
        radius: key.shadowRadius,
        size: key.shadowCameraSize,
        floor: key.shadowFloor,
      },
    };
  }
}
