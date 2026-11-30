import * as THREE from 'three';
import { FOG } from '../../Config/fog';
import { LIGHTING } from '../../Config/lighting';
import type { DayPreset } from '../../Types/dayNight';
import type {
  LightingParams,
  LightingUpdate,
  Offset,
} from '../../Types/lighting';

export default class Lighting {
  private static readonly SUN_HANDOVER = [-0.1, 0.1] as const; // sun y over which the key turns from moon to sun

  private readonly scene: THREE.Scene;
  private readonly groundTint: THREE.Color;
  private readonly key: THREE.DirectionalLight;
  private readonly fill: THREE.DirectionalLight;
  private readonly back: THREE.DirectionalLight;
  private readonly hemisphere: THREE.HemisphereLight;

  public readonly params: LightingParams;
  public readonly keyDirection: THREE.Vector3; // unit vector from the key light's target to the light

  public constructor(scene: THREE.Scene) {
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

  public update(target: THREE.Vector3, sky: LightingUpdate): void {
    this.aimKey(sky);
    this.moveKey(target);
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

  private addToScene(): void {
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

  private aimKey(sky: LightingUpdate): void {
    const [low, high] = Lighting.SUN_HANDOVER;
    const sunShare = sky.sunVisible
      ? THREE.MathUtils.smoothstep(sky.sunDirection.y, low, high)
      : 0;
    const direction = this.keyDirection
      .copy(sky.moonDirection)
      .lerp(sky.sunDirection, sunShare)
      .normalize();
    const { minElevation } = this.params.key;
    const minY = Math.sin(minElevation);
    if (direction.y < minY) {
      const horizontal = Math.hypot(direction.x, direction.z) || 1;
      const scale = Math.cos(minElevation) / horizontal;
      direction.set(direction.x * scale, minY, direction.z * scale);
    }
  }

  private moveKey(target: THREE.Vector3): void {
    this.key.position
      .copy(target)
      .addScaledVector(this.keyDirection, this.params.key.distance);
    this.key.target.position.copy(target);
    this.key.target.updateMatrixWorld();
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
    this.hemisphere.intensity =
      this.fill.intensity * LIGHTING.hemisphere.intensityOfFill;
  }

  private static defaultParams(): LightingParams {
    const { key } = LIGHTING;
    return {
      key: { distance: key.distance, minElevation: key.minElevation },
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
