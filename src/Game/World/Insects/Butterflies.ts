import * as THREE from 'three';
import { BUTTERFLIES } from '../../../Config/butterflies';
import { DAY_NIGHT } from '../../../Config/dayNight';
import { LAYERS } from '../../../Config/layers';
import { BUTTERFLY_FIELD } from '../../../Config/placement';
import flightBegin from '../../../Shaders/Patches/ButterflyFlight/begin.glsl';
import flightBeginNormal from '../../../Shaders/Patches/ButterflyFlight/beginNormal.glsl';
import flightVertexPars from '../../../Shaders/Patches/ButterflyFlight/vertexPars.glsl';
import wingsColor from '../../../Shaders/Patches/ButterflyWings/color.glsl';
import wingsFragmentPars from '../../../Shaders/Patches/ButterflyWings/fragmentPars.glsl';
import type {
  ButterfliesSetup,
  ButterflyUniforms,
  Palette,
  SwarmMotion,
  SwarmParams,
  SwarmUniforms,
} from '../../../Types/insects';
import type { Season } from '../../../Types/seasons';
import { collectMeshes } from '../Placement/modelGeometry';
import InsectSwarm from './InsectSwarm';

export default class Butterflies {
  private static readonly ATTRIBUTES = [
    {
      name: 'aFlight',
      fields: [
        BUTTERFLY_FIELD.flightPhase,
        BUTTERFLY_FIELD.flightSpeed,
        BUTTERFLY_FIELD.flightRadius,
        BUTTERFLY_FIELD.verticalAmplitude,
      ],
    },
    {
      name: 'aWing',
      fields: [
        BUTTERFLY_FIELD.flapPhase,
        BUTTERFLY_FIELD.flapFrequency,
        BUTTERFLY_FIELD.palette,
        BUTTERFLY_FIELD.colorVariation,
      ],
    },
  ];

  private readonly swarmUniforms: SwarmUniforms;
  private readonly uniforms: ButterflyUniforms;
  private readonly material: THREE.MeshLambertMaterial;
  private readonly swarm: InsectSwarm;
  private season: Season | null;

  public readonly params: SwarmParams;
  public readonly mesh: THREE.InstancedMesh;
  public readonly lift: THREE.IUniform<number>;

  public constructor({ model, placement, clusters }: ButterfliesSetup) {
    this.swarmUniforms = InsectSwarm.createUniforms();
    this.uniforms = Butterflies.createUniforms();
    this.lift = { value: BUTTERFLIES.lift };
    this.material = this.createMaterial();
    this.swarm = new InsectSwarm({
      geometry: Butterflies.wingGeometry(model),
      material: this.material,
      uniforms: this.swarmUniforms,
      placement,
      clusters,
      clusterField: BUTTERFLY_FIELD.cluster,
      attributes: Butterflies.ATTRIBUTES,
      motion: Butterflies.fly,
      config: BUTTERFLIES,
    });
    this.params = this.swarm.params;
    this.mesh = this.swarm.mesh;
    this.mesh.onBeforeRender = this.solidifyForHeat;
    this.season = null;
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
  }

  public resetParams(): void {
    this.lift.value = BUTTERFLIES.lift;
    this.swarm.resetParams();
  }

  public update(
    focus: THREE.Vector3,
    delta: number,
    hour: number,
    season: Season,
  ): void {
    if (season !== this.season) this.applySeason(season);
    const hiddenSeasons: readonly Season[] = BUTTERFLIES.hiddenSeasons;
    const hidden = hiddenSeasons.includes(season);
    this.swarm.update(focus, delta, hidden ? 0 : Butterflies.dayFade(hour));
  }

  public destroy(): void {
    this.swarm.destroy();
    this.material.dispose();
  }

  private readonly solidifyForHeat: THREE.Mesh['onBeforeRender'] = (
    ...[, , camera]
  ): void => {
    this.material.depthWrite = camera.layers.isEnabled(LAYERS.heat);
  };

  private applySeason(season: Season): void {
    this.season = season;
    const whiteSeasons: readonly Season[] = BUTTERFLIES.whiteSeasons;
    const white = whiteSeasons.includes(season);
    const palettes: readonly Palette[] = white
      ? BUTTERFLIES.whitePalettes
      : BUTTERFLIES.palettes;
    const { uWingColors, uMarkColors } = this.uniforms;
    uWingColors.value.forEach((wing, index) => {
      const palette = palettes[index % palettes.length];
      if (!palette) return;
      wing.set(palette[0], palette[1], palette[2]);
      uMarkColors.value[index]?.set(palette[3], palette[4], palette[5]);
    });
  }

  private createMaterial(): THREE.MeshLambertMaterial {
    const material = new THREE.MeshLambertMaterial({
      side: THREE.DoubleSide,
      transparent: true,
      depthWrite: false,
    });
    material.defines = { PALETTE_COUNT: BUTTERFLIES.palettes.length };
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, this.swarmUniforms, this.uniforms, {
        uInsectLift: this.lift,
      });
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
        .replace('#include <common>', `#include <common>\n${wingsFragmentPars}`)
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>\n${wingsColor}`,
        );
      shader.fragmentShader = InsectSwarm.addLift(shader.fragmentShader);
    };
    material.customProgramCacheKey = () => 'butterflies';
    return material;
  }

  private static readonly fly: SwarmMotion = (elapsed, path, out) => {
    const { phase, speed, radius, vertical } = path;
    const time = elapsed * speed + phase;
    const sideTime = elapsed * speed * 1.31 + phase * 0.7;
    out.set(
      Math.sin(time) * radius + Math.sin(time * 2.73) * radius * 0.25,
      Math.sin(time * 1.3) * vertical + Math.sin(time * 0.7) * vertical * 0.4,
      Math.cos(sideTime) * radius * 0.7 + Math.cos(time * 1.47) * radius * 0.2,
    );
  };

  private static wingGeometry(
    model: ButterfliesSetup['model'],
  ): THREE.BufferGeometry {
    const [mesh] = collectMeshes(model);
    if (!mesh) throw new Error('Butterfly model has no mesh');
    return InsectSwarm.maskedGeometry(mesh);
  }

  private static dayFade(hour: number): number {
    const { dawnStart, dawnEnd, duskStart, duskEnd } = DAY_NIGHT;
    if (hour >= dawnEnd && hour < duskStart) return 1;
    if (hour >= dawnStart && hour < dawnEnd) {
      return THREE.MathUtils.inverseLerp(dawnStart, dawnEnd, hour);
    }
    if (hour >= duskStart && hour < duskEnd) {
      return 1 - THREE.MathUtils.inverseLerp(duskStart, duskEnd, hour);
    }
    return 0;
  }

  private static createUniforms(): ButterflyUniforms {
    const count = BUTTERFLIES.palettes.length;
    return {
      uFlapAngle: { value: BUTTERFLIES.flapAngle },
      uWingColors: {
        value: Array.from({ length: count }, () => new THREE.Vector3()),
      },
      uMarkColors: {
        value: Array.from({ length: count }, () => new THREE.Vector3()),
      },
    };
  }
}
