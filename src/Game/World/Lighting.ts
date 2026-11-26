import * as THREE from 'three';
import { LIGHTING } from '../../Config/lighting';
import type { Offset } from '../../Types/lighting';

export default class Lighting {
  private readonly scene: THREE.Scene;
  private readonly groundTint: THREE.Color;
  private shadowParity: number;

  public readonly key: THREE.DirectionalLight;
  public readonly fill: THREE.DirectionalLight;
  public readonly back: THREE.DirectionalLight;
  public readonly hemisphere: THREE.HemisphereLight;
  public readonly orbit: { radius: number; height: number; angle: number };

  public constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.groundTint = new THREE.Color(LIGHTING.hemisphere.groundTint);
    this.shadowParity = 0;
    this.orbit = {
      radius: LIGHTING.key.orbitRadius,
      height: LIGHTING.key.orbitHeight,
      angle: 0,
    };

    this.key = new THREE.DirectionalLight(
      LIGHTING.key.color,
      LIGHTING.key.intensity,
    );
    this.fill = new THREE.DirectionalLight(
      LIGHTING.fill.color,
      LIGHTING.fill.intensity,
    );
    this.back = new THREE.DirectionalLight(
      LIGHTING.back.color,
      LIGHTING.back.intensity,
    );
    this.hemisphere = new THREE.HemisphereLight();

    this.setShadow();
    this.addToScene();
  }

  public setShadowSize(size: number): void {
    const camera = this.key.shadow.camera;
    camera.left = -size;
    camera.right = size;
    camera.top = size;
    camera.bottom = -size;
    camera.updateProjectionMatrix();
  }

  public update(target: THREE.Vector3, fullRate: boolean): void {
    this.shadowParity ^= 1;
    if (fullRate || this.shadowParity === 0) this.moveKey(target);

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
    shadow.radius = key.shadowRadius;
    shadow.bias = key.shadowBias;
    shadow.normalBias = key.shadowNormalBias;
    shadow.camera.near = key.shadowCameraNear;
    shadow.camera.far = key.shadowCameraFar;
    shadow.autoUpdate = false;
    shadow.needsUpdate = true;
    this.setShadowSize(key.shadowCameraSize);
  }

  private addToScene(): void {
    for (const light of [this.key, this.fill, this.back]) {
      this.scene.add(light, light.target);
    }
    this.scene.add(this.hemisphere);
  }

  private moveKey(target: THREE.Vector3): void {
    const { radius, height, angle } = this.orbit;
    this.key.position.set(
      target.x + Math.sin(angle) * radius,
      target.y + height,
      target.z + Math.cos(angle) * radius,
    );
    this.key.target.position.copy(target);
    this.key.target.updateMatrixWorld();
    this.key.shadow.needsUpdate = true;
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
}
