import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { FIREFLIES } from '../../../Config/fireflies';
import { FIREFLY_FIELD } from '../../../Config/placement';
import haloFragment from '../../../Shaders/Fireflies/halo.frag';
import haloVertex from '../../../Shaders/Fireflies/halo.vert';
import shellFragment from '../../../Shaders/Fireflies/shell.frag';
import shellVertex from '../../../Shaders/Fireflies/shell.vert';
import flightBegin from '../../../Shaders/Patches/FireflyFlight/begin.glsl';
import flightBeginNormal from '../../../Shaders/Patches/FireflyFlight/beginNormal.glsl';
import flightVertexPars from '../../../Shaders/Patches/FireflyFlight/vertexPars.glsl';
import glowEmissive from '../../../Shaders/Patches/FireflyGlow/emissive.glsl';
import glowFragmentPars from '../../../Shaders/Patches/FireflyGlow/fragmentPars.glsl';
import type { SunTiming } from '../../../Types/dayNight';
import type {
  FirefliesSetup,
  FireflyGlowParams,
  FireflyUniforms,
  SwarmMotion,
  SwarmParams,
  SwarmUniforms,
} from '../../../Types/insects';
import type { Season } from '../../../Types/seasons';
import { collectMeshes } from '../Placement/modelGeometry';
import { nightFade } from '../Sky/nightFade';
import InsectSwarm from './InsectSwarm';

export default class Fireflies {
  private static readonly ATTRIBUTES = [
    {
      name: 'aFlight',
      fields: [
        FIREFLY_FIELD.driftPhase,
        FIREFLY_FIELD.driftSpeed,
        FIREFLY_FIELD.driftRadius,
        FIREFLY_FIELD.verticalAmplitude,
      ],
    },
    {
      name: 'aGlow',
      fields: [
        FIREFLY_FIELD.flapPhase,
        FIREFLY_FIELD.flashPeriod,
        FIREFLY_FIELD.flashPhase,
        FIREFLY_FIELD.brightness,
      ],
    },
  ];

  private readonly timing: SunTiming;
  private readonly swarmUniforms: SwarmUniforms;
  private readonly uniforms: FireflyUniforms;
  private readonly body: THREE.MeshLambertMaterial;
  private readonly shell: THREE.ShaderMaterial;
  private readonly halo: THREE.ShaderMaterial;
  private readonly swarm: InsectSwarm;

  public readonly params: SwarmParams;
  public readonly glow: FireflyGlowParams;
  public readonly mesh: THREE.InstancedMesh;

  public constructor({ model, placement, clusters, timing }: FirefliesSetup) {
    const source = Fireflies.sourceMesh(model);
    this.timing = timing;
    this.swarmUniforms = InsectSwarm.createUniforms();
    this.uniforms = Fireflies.createUniforms();
    this.glow = Fireflies.defaultGlow();
    this.body = this.createBody(source.material as THREE.MeshStandardMaterial);
    this.shell = this.createGlow(shellVertex, shellFragment);
    this.halo = this.createGlow(haloVertex, haloFragment);
    this.swarm = new InsectSwarm({
      geometry: Fireflies.bodyShellAndHalo(source),
      material: [this.body, this.shell, this.halo],
      uniforms: this.swarmUniforms,
      placement,
      clusters,
      clusterField: FIREFLY_FIELD.cluster,
      attributes: Fireflies.ATTRIBUTES,
      motion: Fireflies.drift,
      config: FIREFLIES,
    });
    this.params = this.swarm.params;
    this.mesh = this.swarm.mesh;
    this.applyGlow();
  }

  public get totalCount(): number {
    return this.swarm.totalCount;
  }

  public get drawnCount(): number {
    return this.swarm.drawnCount;
  }

  public forEachShown(visit: (position: THREE.Vector3) => void): void {
    this.swarm.forEachShown(visit);
  }

  public applyParams(): void {
    this.swarm.applyParams();
    this.applyGlow();
  }

  public resetParams(): void {
    Object.assign(this.glow, Fireflies.defaultGlow());
    this.swarm.resetParams();
    this.applyGlow();
  }

  public update(
    focus: THREE.Vector3,
    delta: number,
    hour: number,
    season: Season,
  ): void {
    const hiddenSeasons: readonly Season[] = FIREFLIES.hiddenSeasons;
    const fade = hiddenSeasons.includes(season)
      ? 0
      : nightFade(hour, this.timing, FIREFLIES.night);
    this.swarm.update(focus, delta, fade);
  }

  public destroy(): void {
    this.swarm.destroy();
    this.body.dispose();
    this.shell.dispose();
    this.halo.dispose();
  }

  private applyGlow(): void {
    this.body.emissiveIntensity = this.glow.emissiveIntensity;
    this.uniforms.uSelfLight.value = this.glow.selfLight;
    this.uniforms.uBodyLift.value = this.glow.bodyLift;
    this.uniforms.uShellInflate.value = this.glow.shellInflate;
    this.uniforms.uShellIntensity.value = this.glow.shellIntensity;
    this.uniforms.uHaloSize.value = this.glow.haloSize;
    this.uniforms.uHaloIntensity.value = this.glow.haloIntensity;
    this.uniforms.uEmber.value = this.glow.ember;
  }

  private createBody(
    source: THREE.MeshStandardMaterial,
  ): THREE.MeshLambertMaterial {
    const material = new THREE.MeshLambertMaterial({
      map: source.map,
      emissive: 0xffffff,
      emissiveMap: source.emissiveMap,
      side: THREE.DoubleSide,
    });
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, this.swarmUniforms, this.uniforms);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>\n${flightVertexPars}`)
        .replace(
          '#include <beginnormal_vertex>',
          `#include <beginnormal_vertex>\n${flightBeginNormal}`,
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>\n${flightBegin}`,
        );
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\n${glowFragmentPars}`)
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>\n${glowEmissive}`,
        );
    };
    material.customProgramCacheKey = () => 'fireflies';
    return material;
  }

  private createGlow(
    vertexShader: string,
    fragmentShader: string,
  ): THREE.ShaderMaterial {
    return new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms: { ...this.swarmUniforms, ...this.uniforms },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
  }

  private static readonly drift: SwarmMotion = (elapsed, path, out) => {
    const { phase, speed, radius, vertical } = path;
    const time = elapsed * speed + phase;
    const wander = time + 1.9 * Math.sin(time * 0.5);
    out.set(
      Math.sin(wander) * radius + Math.sin(wander * 2.3) * radius * 0.3,
      Math.sin(wander * 0.9) * vertical +
        Math.sin(wander * 2.7) * vertical * 0.3,
      Math.cos(wander * 0.83) * radius + Math.cos(wander * 1.9) * radius * 0.25,
    );
  };

  private static sourceMesh(model: FirefliesSetup['model']): THREE.Mesh {
    const [mesh] = collectMeshes(model);
    if (!mesh) throw new Error('Firefly model has no mesh');
    return mesh;
  }

  private static bodyShellAndHalo(source: THREE.Mesh): THREE.BufferGeometry {
    const body = InsectSwarm.maskedGeometry(source);
    body.scale(FIREFLIES.scale, FIREFLIES.scale, FIREFLIES.scale);
    const mask = body.getAttribute('aWingMask');
    const shell = body.clone();
    shell.setIndex(Fireflies.glowingTriangles(body));
    const halo = new THREE.PlaneGeometry(1, 1);
    halo.setAttribute(
      'aWingMask',
      new THREE.BufferAttribute(
        new Float32Array(halo.getAttribute('position').count * mask.itemSize),
        mask.itemSize,
      ),
    );
    const merged = mergeGeometries([body, shell, halo], true);
    body.dispose();
    shell.dispose();
    halo.dispose();
    return merged;
  }

  private static glowingTriangles(geometry: THREE.BufferGeometry): number[] {
    const mask = geometry.getAttribute('aWingMask');
    const index = geometry.getIndex();
    if (!index) throw new Error('Firefly model is not indexed');
    const glowing: number[] = [];
    for (let i = 0; i < index.count; i += 3) {
      const corners = [index.getX(i), index.getX(i + 1), index.getX(i + 2)];
      if (corners.every((corner) => mask.getZ(corner) > 0.5)) {
        glowing.push(...corners);
      }
    }
    return glowing;
  }

  private static createUniforms(): FireflyUniforms {
    const { scale, halo, flash } = FIREFLIES;
    return {
      uFlapAngle: { value: FIREFLIES.flapAngle },
      uFlapFrequency: { value: FIREFLIES.flapFrequency },
      uWingHinge: { value: FIREFLIES.wingHinge * scale },
      uCoverAngle: { value: FIREFLIES.coverAngle },
      uCoverHinge: { value: FIREFLIES.coverHinge * scale },
      uEmber: { value: FIREFLIES.ember },
      uFlashRise: { value: flash.rise },
      uFlashHold: { value: flash.hold },
      uFlashFall: { value: flash.fall },
      uLanternOffset: {
        value: new THREE.Vector3(...FIREFLIES.lantern).multiplyScalar(scale),
      },
      uGlowColor: { value: new THREE.Color(FIREFLIES.glowColor) },
      uSelfLight: { value: FIREFLIES.selfLight },
      uSelfLightReach: { value: FIREFLIES.selfLightReach },
      uBodyLift: { value: FIREFLIES.bodyLift },
      uShellInflate: { value: FIREFLIES.shell.inflate },
      uShellSharpness: { value: FIREFLIES.shell.sharpness },
      uShellIntensity: { value: FIREFLIES.shell.intensity },
      uHaloSize: { value: halo.size },
      uHaloIntensity: { value: halo.intensity },
      uFadeNear: { value: halo.fadeNear },
      uFadeFar: { value: halo.fadeFar },
    };
  }

  private static defaultGlow(): FireflyGlowParams {
    return {
      emissiveIntensity: FIREFLIES.emissiveIntensity,
      selfLight: FIREFLIES.selfLight,
      bodyLift: FIREFLIES.bodyLift,
      shellInflate: FIREFLIES.shell.inflate,
      shellIntensity: FIREFLIES.shell.intensity,
      haloSize: FIREFLIES.halo.size,
      haloIntensity: FIREFLIES.halo.intensity,
      ember: FIREFLIES.ember,
    };
  }
}
