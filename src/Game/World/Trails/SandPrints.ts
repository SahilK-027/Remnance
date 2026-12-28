import * as THREE from 'three';
import { TERRAIN } from '../../../Config/terrain';
import { SAND_PRINTS } from '../../../Config/trails';
import { WATER } from '../../../Config/water';
import beginNormal from '../../../Shaders/Patches/SandPrints/beginNormal.glsl';
import color from '../../../Shaders/Patches/SandPrints/color.glsl';
import fragmentPars from '../../../Shaders/Patches/SandPrints/fragmentPars.glsl';
import normal from '../../../Shaders/Patches/SandPrints/normal.glsl';
import vertexPars from '../../../Shaders/Patches/SandPrints/vertexPars.glsl';
import vertex from '../../../Shaders/Patches/Trail/vertex.glsl';
import type { SandPrintsSetup } from '../../../Types/trails';
import TrailPatch from './TrailPatch';

export default class SandPrints {
  private static readonly SHARED_WITH_TERRAIN = [
    'uBakedHeightMap',
    'uBakedHeightSize',
    'uTerrainSize',
    'uDisplacementMap',
    'uRockNoiseUvScale',
    'uRockBreakup',
    'uSandColor1',
    'uSandColor2',
    'uSandColorMap',
    'uSandAoMap',
    'uSandTiling',
    'uSandColorStrength',
    'uSandAoStrength',
    'uShoreDistanceMap',
    'uShoreDistanceRange',
    'uIslandRadius',
    'uBeachRingWidth',
    'uBeachSandHeight',
    'uFoamWeb',
    'uWaveNoise',
    'uShoreSeconds',
    'uWaveTime',
    'uSeaEdge',
  ] as const;
  private static readonly BEACH_INNER_SHARE = 1.5; // beach widths inside the island radius where prints may start
  private static readonly PAW_MARGIN = 2;

  private readonly heightField: SandPrintsSetup['heightField'];
  private readonly beachMinRadius: number;
  private readonly maxSandHeight: number;

  public readonly uniforms: Record<string, THREE.IUniform>;
  public readonly material: THREE.MeshLambertMaterial;
  public readonly trail: TrailPatch;
  public enabled: boolean;

  public constructor(setup: SandPrintsSetup) {
    this.heightField = setup.heightField;
    this.beachMinRadius =
      TERRAIN.islandRadius - TERRAIN.beachWidth * SandPrints.BEACH_INNER_SHARE;
    this.maxSandHeight = WATER.level + SAND_PRINTS.maxHeightAboveWater;
    this.enabled = SAND_PRINTS.enabled;
    this.uniforms = SandPrints.createUniforms(setup.terrainUniforms);
    this.material = this.createMaterial();
    this.trail = new TrailPatch({
      config: SAND_PRINTS,
      material: this.material,
      uniforms: this.uniforms,
      accepts: (x, z) => this.isOnSand(x, z),
    });
  }

  public get mesh(): THREE.Mesh {
    return this.trail.mesh;
  }

  public acceptsPaw(x: number, z: number): boolean {
    if (!this.enabled) return false;
    const radius = this.beachMinRadius - SandPrints.PAW_MARGIN;
    return x * x + z * z > radius * radius;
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
    if (this.enabled)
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
    if (this.enabled) this.trail.addHoof(x, z, heading, length, width, depth);
  }

  public applyDefaults(): void {
    const { lift, printDarken, footprintDepth, rimHeight, normalStrength } =
      SAND_PRINTS;
    this.set('uLift', lift);
    this.set('uPrintDarken', printDarken);
    this.set('uFootDepth', footprintDepth);
    this.set('uRimHeight', rimHeight);
    this.set('uNormalPush', normalStrength);
    this.set('uDebugPatch', 0);
    this.material.wireframe = false;
    this.enabled = SAND_PRINTS.enabled;
    this.trail.applyDefaults();
  }

  public update(
    position: THREE.Vector3,
    walking: boolean,
    delta: number,
  ): void {
    const trail = this.trail;
    if (!this.enabled) {
      trail.setVisible(false);
      return;
    }
    const debug = (this.uniforms.uDebugPatch?.value as number) > 0.5;
    const inner = this.beachMinRadius - SAND_PRINTS.patchSize;
    const inland =
      position.x * position.x + position.z * position.z < inner * inner;
    if (!trail.isActive && !debug && inland) {
      trail.setVisible(false);
      return;
    }
    trail.follow(position.x, position.z);
    if (walking) trail.walk(position.x, position.z);
    else trail.holdStep(position.x, position.z);
    trail.fade(delta);
    trail.setVisible(trail.isActive || debug);
  }

  public destroy(): void {
    this.trail.destroy();
    this.material.dispose();
  }

  private isOnSand(x: number, z: number): boolean {
    if (Math.hypot(x, z) < this.beachMinRadius) return false;
    const height = this.heightField.getHeight(x, z);
    return height > WATER.level - 0.5 && height < this.maxSandHeight;
  }

  private createMaterial(): THREE.MeshLambertMaterial {
    const material = new THREE.MeshLambertMaterial({
      transparent: true,
      depthWrite: false,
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
        .replace('#include <normal_fragment_begin>', normal);
    };
    material.customProgramCacheKey = (): string => 'sandPrints';
    return material;
  }

  private set(name: string, value: number): void {
    const uniform = this.uniforms[name];
    if (uniform) uniform.value = value;
  }

  private static createUniforms(
    terrain: Record<string, THREE.IUniform>,
  ): Record<string, THREE.IUniform> {
    const uniforms: Record<string, THREE.IUniform> = {
      uLift: { value: SAND_PRINTS.lift },
      uPrintDarken: { value: SAND_PRINTS.printDarken },
    };
    for (const name of SandPrints.SHARED_WITH_TERRAIN) {
      const shared = terrain[name];
      if (!shared) throw new Error(`Terrain uniform "${name}" is missing`);
      uniforms[name] = shared;
    }
    return uniforms;
  }
}
