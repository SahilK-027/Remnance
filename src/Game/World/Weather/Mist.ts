import * as THREE from 'three';
import { CALENDAR } from '../../../Config/calendar';
import { SEASONS } from '../../../Config/seasons';
import { WEATHER } from '../../../Config/weather';
import alpha from '../../../Shaders/Patches/Mist/alpha.glsl';
import color from '../../../Shaders/Patches/Mist/color.glsl';
import fragmentPars from '../../../Shaders/Patches/Mist/fragmentPars.glsl';
import map from '../../../Shaders/Patches/Mist/map.glsl';
import vertex from '../../../Shaders/Patches/Mist/vertex.glsl';
import vertexPars from '../../../Shaders/Patches/Mist/vertexPars.glsl';
import type { SeasonMistConfig } from '../../../Types/seasons';
import type { MistSkyUniforms } from '../../../Types/weather';
import type { WindState } from '../../../Types/wind';
import { stepToward } from '../../Utils/smoothing';
import type HeightField from '../Terrain/HeightField';

interface MistPlane {
  readonly position: THREE.Vector3;
  readonly velocity: THREE.Vector3;
  readonly scale: number;
  readonly seedA: number;
  readonly seedB: number;
  readonly speed: number;
  readonly heightShare: number;
  readonly bobPhase: number;
  alpha: number;
}

export default class Mist {
  private static readonly CACHE_KEY = 'mist';
  private static readonly CAPACITY = Math.max(
    ...CALENDAR.seasons.flatMap((season) => {
      const { mist } = SEASONS.looks[season];
      return [
        mist.night.maxCount,
        mist.dawn.maxCount,
        mist.day.maxCount,
        mist.dusk.maxCount,
      ];
    }),
  );

  private readonly heightField: HeightField;
  private readonly planes: MistPlane[];
  private readonly geometry: THREE.PlaneGeometry;
  private readonly material: THREE.MeshBasicMaterial;
  private readonly uniforms: {
    readonly uMistSky: THREE.IUniform<THREE.Color>;
    readonly uMistHorizon: THREE.IUniform<THREE.Color>;
    readonly uMistTune: THREE.IUniform<THREE.Vector2>;
    readonly uMistScroll: THREE.IUniform<THREE.Vector2>;
    readonly uMistCenter: THREE.IUniform<THREE.Vector3>;
    readonly uMistRadius: THREE.IUniform<number>;
    readonly uMistGain: THREE.IUniform<number>;
    readonly uMistFade: THREE.IUniform<THREE.Vector3>;
  };
  private readonly center: THREE.Vector3;
  private readonly viewDirection: THREE.Vector3;
  private readonly billboard: THREE.Quaternion;
  private readonly right: THREE.Vector3;
  private readonly up: THREE.Vector3;
  private readonly dummy: THREE.Object3D;
  private readonly seedColor: THREE.Color;
  private readonly stillWind: THREE.Vector2; // a frozen picture turns the planes without moving them
  private centerReady: boolean;
  private time: number;
  private targetOpacity: number;
  private maxOpacity: number;

  public readonly mesh: THREE.InstancedMesh;
  public enabled: boolean;
  public opacity: number;
  public radius: number;
  public activeCount: number;

  public constructor(
    heightField: HeightField,
    texture: THREE.Texture,
    sky: MistSkyUniforms,
  ) {
    const settings = WEATHER.mist;
    this.heightField = heightField;
    this.planes = [];
    this.geometry = new THREE.PlaneGeometry(
      settings.planeSize,
      settings.planeSize,
    );
    this.uniforms = {
      uMistSky: sky.skyColor,
      uMistHorizon: sky.horizonColor,
      uMistTune: {
        value: new THREE.Vector2(settings.skyMatch, settings.skyFade),
      },
      uMistScroll: { value: new THREE.Vector2() },
      uMistCenter: { value: new THREE.Vector3() },
      uMistRadius: { value: settings.radius },
      uMistGain: { value: settings.coverageGain },
      uMistFade: {
        value: new THREE.Vector3(
          settings.nearFadeStart,
          settings.nearFadeEnd,
          settings.edgeFadeStart,
        ),
      },
    };
    this.material = this.createMaterial(texture);
    this.mesh = new THREE.InstancedMesh(
      this.geometry,
      this.material,
      Mist.CAPACITY,
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = settings.renderOrder;
    this.mesh.visible = false;
    this.center = new THREE.Vector3();
    this.viewDirection = new THREE.Vector3();
    this.billboard = new THREE.Quaternion();
    this.right = new THREE.Vector3();
    this.up = new THREE.Vector3();
    this.dummy = new THREE.Object3D();
    this.seedColor = new THREE.Color();
    this.stillWind = new THREE.Vector2();
    this.centerReady = false;
    this.time = 0;
    this.targetOpacity = 0;
    this.maxOpacity = 0;
    this.enabled = false;
    this.opacity = 0;
    this.radius = settings.radius;
    this.activeCount = Mist.CAPACITY;
    this.createPlanes();
  }

  public applyPhase(phase: SeasonMistConfig): void {
    if (!phase.enabled) {
      this.disable();
      return;
    }
    this.maxOpacity = phase.opacity * WEATHER.mist.opacityScale;
    this.targetOpacity = this.maxOpacity;
    this.radius = phase.radius;
    this.activeCount = Math.min(phase.maxCount, Mist.CAPACITY);
    this.mesh.count = this.activeCount;
    this.enabled = true;
    this.mesh.visible = true;
  }

  public disable(): void {
    this.enabled = false;
    this.targetOpacity = 0;
  }

  public face(camera: THREE.Camera): void {
    if (!this.mesh.visible || this.opacity === 0) return;
    camera.getWorldQuaternion(this.billboard);
    this.drift(this.stillWind, 0, 0);
  }

  public update(
    focus: THREE.Vector3,
    camera: THREE.Camera,
    mistColor: THREE.Color,
    fogColor: THREE.Color,
    wind: WindState,
    delta: number,
  ): void {
    this.material.color.copy(mistColor).lerp(fogColor, WEATHER.mist.hazeMatch);
    if (!this.mesh.visible) return;
    if (this.opacity !== this.targetOpacity) {
      this.opacity = stepToward(
        this.opacity,
        this.targetOpacity,
        WEATHER.mist.fadeSpeed * delta,
      );
      this.material.opacity = this.opacity;
      if (this.opacity === 0 && this.targetOpacity === 0) {
        this.mesh.visible = false;
      }
    }
    if (!this.enabled || this.opacity === 0) return;
    this.follow(focus, camera, delta);
    const windShare = Math.min(
      1,
      wind.sustainedSpeed / WEATHER.mist.referenceWindSpeed,
    );
    camera.getWorldQuaternion(this.billboard);
    this.time += delta;
    this.scroll(wind.prevailingDirection, windShare, delta);
    this.drift(wind.prevailingDirection, windShare, delta);
  }

  public destroy(): void {
    this.geometry.dispose();
    this.material.dispose();
    this.mesh.dispose();
    this.mesh.removeFromParent();
  }

  private follow(
    focus: THREE.Vector3,
    camera: THREE.Camera,
    delta: number,
  ): void {
    const { forwardBias, forwardBiasSmooth } = WEATHER.mist;
    let targetX = focus.x;
    let targetZ = focus.z;
    const view = camera.getWorldDirection(this.viewDirection);
    const flat = Math.hypot(view.x, view.z);
    if (flat > 1e-3) {
      const bias = (this.radius * forwardBias) / flat;
      targetX += view.x * bias;
      targetZ += view.z * bias;
    }
    const center = this.center;
    if (!this.centerReady) {
      center.set(targetX, focus.y, targetZ);
      this.centerReady = true;
    } else {
      const share = 1 - Math.exp(-forwardBiasSmooth * delta);
      center.x += (targetX - center.x) * share;
      center.z += (targetZ - center.z) * share;
      center.y = focus.y;
    }
    this.uniforms.uMistCenter.value.copy(center);
    this.uniforms.uMistRadius.value = this.radius;
  }

  private scroll(wind: THREE.Vector2, windShare: number, delta: number): void {
    const { scrollRate, stretchX, stretchY, rise } = WEATHER.mist;
    const right = this.right.set(1, 0, 0).applyQuaternion(this.billboard);
    const up = this.up.set(0, 1, 0).applyQuaternion(this.billboard);
    const rate = scrollRate * (0.5 + windShare) * delta;
    const scroll = this.uniforms.uMistScroll.value;
    scroll.x += (wind.x * right.x + wind.y * right.z) * rate;
    scroll.y +=
      (wind.x * up.x + wind.y * up.z) * rate * (stretchX / stretchY) +
      rise * delta;
    scroll.x -= Math.floor(scroll.x);
    scroll.y -= Math.floor(scroll.y);
  }

  private drift(wind: THREE.Vector2, windShare: number, delta: number): void {
    const settings = WEATHER.mist;
    const flowSpeed =
      settings.driftSpeed * (0.6 + windShare * 1.4) * settings.flowStrength;
    const relax = Math.min(1, settings.flowRelax * delta);
    const heightShare = Math.min(1, settings.heightFollow * delta);
    const fadeStep = settings.instanceFadeSpeed * delta;
    const radiusSq = this.radius * this.radius;
    const { x: centerX, z: centerZ } = this.center;
    const time = this.time;
    let colorsChanged = false;
    for (let i = 0; i < this.activeCount; i++) {
      const plane = this.planes[i];
      if (!plane) continue;
      if (plane.alpha < 1) {
        plane.alpha = Math.min(plane.alpha + fadeStep, 1);
        colorsChanged = true;
      }
      this.mesh.setColorAt(
        i,
        this.seedColor.setRGB(plane.alpha, plane.seedA, plane.seedB),
      );
      if (plane.alpha <= 0) continue;
      const heading =
        Math.sin(plane.position.x * settings.meanderScale + time * 0.05) *
        Math.cos(
          plane.position.z * settings.meanderScale * 0.87 - time * 0.04,
        ) *
        settings.meander;
      const cosHeading = Math.cos(heading);
      const sinHeading = Math.sin(heading);
      const speed = flowSpeed * plane.speed;
      plane.velocity.x +=
        ((wind.x * cosHeading - wind.y * sinHeading) * speed -
          plane.velocity.x) *
        relax;
      plane.velocity.z +=
        ((wind.x * sinHeading + wind.y * cosHeading) * speed -
          plane.velocity.z) *
        relax;
      plane.position.x += plane.velocity.x * delta;
      plane.position.z += plane.velocity.z * delta;
      const wrapped = this.wrap(plane, centerX, centerZ, radiusSq);
      const targetY =
        this.heightField.getHeight(plane.position.x, plane.position.z) +
        settings.minHeight +
        plane.heightShare * (settings.maxHeight - settings.minHeight) +
        Math.sin(time * 0.12 + plane.bobPhase) * settings.bobAmplitude;
      plane.position.y = wrapped
        ? targetY
        : plane.position.y + (targetY - plane.position.y) * heightShare;
      this.dummy.position.copy(plane.position);
      this.dummy.quaternion.copy(this.billboard);
      this.dummy.scale.set(
        plane.scale * settings.stretchX,
        plane.scale * settings.stretchY,
        plane.scale,
      );
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    if (colorsChanged && this.mesh.instanceColor) {
      this.mesh.instanceColor.needsUpdate = true;
    }
  }

  private wrap(
    plane: MistPlane,
    centerX: number,
    centerZ: number,
    radiusSq: number,
  ): boolean {
    const offsetX = plane.position.x - centerX;
    const offsetZ = plane.position.z - centerZ;
    const distanceSq = offsetX * offsetX + offsetZ * offsetZ;
    if (distanceSq <= radiusSq) return false;
    if (distanceSq > radiusSq * 2.25) {
      const angle = Math.random() * Math.PI * 2;
      const distance = Math.sqrt(Math.random()) * this.radius;
      plane.position.x = centerX + Math.cos(angle) * distance;
      plane.position.z = centerZ + Math.sin(angle) * distance;
      return true;
    }
    const jitter = (Math.random() - 0.5) * 0.9;
    const cosJitter = Math.cos(jitter);
    const sinJitter = Math.sin(jitter);
    const mirror = (-0.97 * this.radius) / Math.sqrt(distanceSq);
    plane.position.x =
      centerX + (offsetX * cosJitter - offsetZ * sinJitter) * mirror;
    plane.position.z =
      centerZ + (offsetX * sinJitter + offsetZ * cosJitter) * mirror;
    return true;
  }

  private createPlanes(): void {
    const settings = WEATHER.mist;
    for (let i = 0; i < Mist.CAPACITY; i++) {
      const angle = Math.random() * Math.PI * 2;
      const distance =
        settings.exclusionRadius +
        Math.random() * (settings.radius - settings.exclusionRadius);
      const x = Math.cos(angle) * distance;
      const z = Math.sin(angle) * distance;
      const y =
        this.heightField.getHeight(x, z) +
        settings.minHeight +
        Math.random() * (settings.maxHeight - settings.minHeight);
      const plane: MistPlane = {
        position: new THREE.Vector3(x, y, z),
        velocity: new THREE.Vector3(
          (Math.random() - 0.5) * settings.driftSpeed,
          (Math.random() - 0.5) * settings.verticalSpeed,
          (Math.random() - 0.5) * settings.driftSpeed,
        ),
        scale:
          settings.minScale +
          Math.random() * (settings.maxScale - settings.minScale),
        seedA: Math.random(),
        seedB: Math.random(),
        speed: 0.8 + Math.random() * 0.4,
        heightShare: Math.random(),
        bobPhase: Math.random() * Math.PI * 2,
        alpha: 0,
      };
      this.planes.push(plane);
      this.dummy.position.copy(plane.position);
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
      this.mesh.setColorAt(i, this.seedColor.setRGB(0, 0, 0));
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  private createMaterial(texture: THREE.Texture): THREE.MeshBasicMaterial {
    const settings = WEATHER.mist;
    const material = new THREE.MeshBasicMaterial({
      map: texture,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      alphaTest: settings.alphaTest,
      side: THREE.DoubleSide,
      fog: false,
      color: settings.color,
    });
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, this.uniforms);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>\n${vertexPars}`)
        .replace(
          '#include <project_vertex>',
          `#include <project_vertex>\n${vertex}`,
        );
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\n${fragmentPars}`)
        .replace('#include <map_fragment>', map)
        .replace('#include <color_fragment>', color)
        .replace('#include <alphatest_fragment>', alpha);
    };
    material.customProgramCacheKey = () => Mist.CACHE_KEY;
    return material;
  }
}
