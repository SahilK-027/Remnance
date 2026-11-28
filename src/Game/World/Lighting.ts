import * as THREE from 'three';
import { LIGHTING } from '../../Config/lighting';
import type { LightingParams, LightParams, Offset } from '../../Types/lighting';

export default class Lighting {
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
    this.keyDirection = new THREE.Vector3();

    this.setShadow();
    this.addToScene();
    this.applyParams();
  }

  public applyParams(): void {
    const { key, shadow, fill, back } = this.params;
    Lighting.applyLight(this.key, key);
    Lighting.applyLight(this.fill, fill);
    Lighting.applyLight(this.back, back);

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
    const { key, shadow, fill, back } = this.params;
    Object.assign(shadow, defaults.shadow);
    for (const [target, source] of [
      [key, defaults.key],
      [fill, defaults.fill],
      [back, defaults.back],
    ] as const) {
      target.color.copy(source.color);
      target.intensity = source.intensity;
    }
    key.orbitAngle = defaults.key.orbitAngle;
    key.orbitRadius = defaults.key.orbitRadius;
    key.orbitHeight = defaults.key.orbitHeight;
    this.applyParams();
  }

  public update(target: THREE.Vector3): void {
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

  private moveKey(target: THREE.Vector3): void {
    const { orbitRadius, orbitHeight, orbitAngle } = this.params.key;
    this.key.position.set(
      target.x + Math.sin(orbitAngle) * orbitRadius,
      target.y + orbitHeight,
      target.z + Math.cos(orbitAngle) * orbitRadius,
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
    this.hemisphere.intensity =
      this.fill.intensity * LIGHTING.hemisphere.intensityOfFill;
  }

  private static defaultParams(): LightingParams {
    const { key, fill, back } = LIGHTING;
    return {
      key: {
        color: new THREE.Color(key.color),
        intensity: key.intensity,
        orbitAngle: 0,
        orbitRadius: key.orbitRadius,
        orbitHeight: key.orbitHeight,
      },
      shadow: {
        bias: key.shadowBias,
        normalBias: key.shadowNormalBias,
        radius: key.shadowRadius,
        size: key.shadowCameraSize,
      },
      fill: { color: new THREE.Color(fill.color), intensity: fill.intensity },
      back: { color: new THREE.Color(back.color), intensity: back.intensity },
    };
  }

  private static applyLight(
    light: THREE.DirectionalLight,
    params: LightParams,
  ): void {
    light.color.copy(params.color);
    light.intensity = params.intensity;
  }
}
