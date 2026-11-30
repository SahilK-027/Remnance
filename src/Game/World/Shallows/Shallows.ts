import * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { LAYERS } from '../../../Config/layers';
import { SHALLOWS } from '../../../Config/shallows';
import { TERRAIN } from '../../../Config/terrain';
import color from '../../../Shaders/Patches/Shallows/color.glsl';
import fade from '../../../Shaders/Patches/Shallows/fade.glsl';
import fragmentPars from '../../../Shaders/Patches/Shallows/fragmentPars.glsl';
import tint from '../../../Shaders/Patches/Shallows/tint.glsl';
import vertexPars from '../../../Shaders/Patches/Shallows/vertexPars.glsl';
import weed from '../../../Shaders/Patches/Shallows/weed.glsl';
import weedPars from '../../../Shaders/Patches/Shallows/weedPars.glsl';
import type { PlacementSet } from '../../../Types/placement';
import type { ChunkGrid, ShallowsSetup } from '../../../Types/shallows';
import type { ShaderSource } from '../../Utils/shaderPatch';
import ChunkWindow from '../Placement/ChunkWindow';
import { collectMeshes } from '../Placement/modelGeometry';

export default class Shallows {
  private static readonly MATRIX_SIZE = 16;
  private static readonly STONE_FIELDS = 17; // matrix, then the breaks-surface flag
  private static readonly KEPT_ATTRIBUTES = ['position', 'normal', 'uv'];

  private readonly center: THREE.IUniform<THREE.Vector3>;
  private readonly stoneWindows: ChunkWindow[];
  private readonly casterWindows: ChunkWindow[]; // white cuts for the toon ripple mask
  private readonly weedWindows: ChunkWindow[];
  private readonly casterMaterial: THREE.MeshBasicMaterial;

  public readonly fade: THREE.IUniform<THREE.Vector2>; // m, shrink start and end
  public readonly weedUniforms: Record<string, THREE.IUniform>;
  public readonly stoneMaterial: THREE.MeshLambertMaterial;
  public readonly weedMaterial: THREE.MeshLambertMaterial;
  public readonly stones: THREE.Group;
  public readonly weeds: THREE.Group;
  public readonly group: THREE.Group;

  public constructor(setup: ShallowsSetup) {
    const grid = Shallows.createGrid();
    this.center = { value: new THREE.Vector3() };
    this.fade = { value: new THREE.Vector2() };
    this.weedUniforms = {
      uWeedTime: setup.waterTime,
      uWeedBase: { value: new THREE.Color() },
      uWeedTip: { value: new THREE.Color() },
      uWeedGradient: { value: 0 },
      uWeedSway: { value: new THREE.Vector2() },
    };
    this.applyDefaults();
    this.stoneMaterial = this.createStoneMaterial(setup.rockTexture);
    this.weedMaterial = this.createWeedMaterial();
    this.casterMaterial = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      fog: false,
      side: THREE.DoubleSide,
    });
    this.stones = new THREE.Group();
    this.weeds = new THREE.Group();
    this.group = new THREE.Group();
    this.group.add(this.stones, this.weeds);

    this.stoneWindows = [];
    this.casterWindows = [];
    setup.stoneModels.forEach((model, type) => {
      const geometry = Shallows.stoneGeometry(model);
      const { all, breaking } = Shallows.splitStones(
        setup.stonePlacement,
        type,
      );
      const stones = new ChunkWindow(geometry, this.stoneMaterial, all, grid);
      this.stoneWindows.push(stones);
      this.stones.add(stones.mesh);
      if (breaking.length === 0) return;
      const caster = new ChunkWindow(
        geometry,
        this.casterMaterial,
        breaking,
        grid,
      );
      caster.mesh.receiveShadow = false;
      caster.mesh.layers.set(LAYERS.ripple);
      this.casterWindows.push(caster);
      this.group.add(caster.mesh);
    });

    this.weedWindows = Shallows.weedGeometries(setup.weedsModel).map(
      (geometry, variant) => {
        const matrices =
          setup.weedPlacement.types[variant] ?? new Float32Array();
        const weeds = new ChunkWindow(
          geometry,
          this.weedMaterial,
          matrices,
          grid,
        );
        this.weeds.add(weeds.mesh);
        return weeds;
      },
    );
  }

  public get stoneCount(): number {
    return Shallows.sum(this.stoneWindows, (window) => window.total);
  }

  public get weedCount(): number {
    return Shallows.sum(this.weedWindows, (window) => window.total);
  }

  public get drawnStoneCount(): number {
    return Shallows.sum(this.stoneWindows, (window) => window.mesh.count);
  }

  public get drawnWeedCount(): number {
    return Shallows.sum(this.weedWindows, (window) => window.mesh.count);
  }

  public update(focus: THREE.Vector3): void {
    this.center.value.copy(focus);
    for (const windows of [
      this.stoneWindows,
      this.casterWindows,
      this.weedWindows,
    ]) {
      for (const window of windows) window.setCenter(focus.x, focus.z);
    }
  }

  public applyDefaults(): void {
    const { weeds, fadeEnd, fadeStart } = SHALLOWS;
    const grid = Shallows.createGrid();
    const end = Math.min(fadeEnd, grid.size * grid.reach - 2);
    this.fade.value.set(end * fadeStart, end);
    (this.weedUniforms.uWeedBase?.value as THREE.Color).setHex(
      weeds.season.spring.base,
    );
    (this.weedUniforms.uWeedTip?.value as THREE.Color).setHex(
      weeds.season.spring.tip,
    );
    (this.weedUniforms.uWeedGradient as THREE.IUniform<number>).value =
      weeds.gradientPower;
    (this.weedUniforms.uWeedSway?.value as THREE.Vector2).set(
      weeds.swayAmount,
      weeds.swaySpeed,
    );
  }

  public destroy(): void {
    const geometries = new Set<THREE.BufferGeometry>();
    for (const windows of [
      this.stoneWindows,
      this.casterWindows,
      this.weedWindows,
    ]) {
      for (const window of windows) {
        geometries.add(window.mesh.geometry);
        window.destroy();
      }
    }
    for (const geometry of geometries) geometry.dispose();
    this.stoneMaterial.dispose();
    this.weedMaterial.dispose();
    this.casterMaterial.dispose();
    this.group.removeFromParent();
  }

  private createStoneMaterial(
    texture: THREE.Texture,
  ): THREE.MeshLambertMaterial {
    const { stones } = SHALLOWS;
    const material = new THREE.MeshLambertMaterial({
      map: texture,
      color: stones.color,
    });
    const tintLow = new THREE.Vector3(...stones.tintLow);
    const tintHigh = new THREE.Vector3(...stones.tintHigh);
    material.onBeforeCompile = (shader): void => {
      this.patchCommon(shader, tintLow, tintHigh);
      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>\n${fade}`,
      );
    };
    material.customProgramCacheKey = (): string => 'shallowStone';
    return material;
  }

  private createWeedMaterial(): THREE.MeshLambertMaterial {
    const { weeds } = SHALLOWS;
    const material = new THREE.MeshLambertMaterial();
    const tintLow = new THREE.Vector3(...weeds.tintLow);
    const tintHigh = new THREE.Vector3(...weeds.tintHigh);
    material.onBeforeCompile = (shader): void => {
      this.patchCommon(shader, tintLow, tintHigh);
      Object.assign(shader.uniforms, this.weedUniforms);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>\n${weedPars}`)
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>\n${weed}\n${fade}`,
        );
    };
    material.customProgramCacheKey = (): string => 'shallowWeed';
    return material;
  }

  private patchCommon(
    shader: ShaderSource,
    tintLow: THREE.Vector3,
    tintHigh: THREE.Vector3,
  ): void {
    shader.uniforms.uFadeCenter = this.center;
    shader.uniforms.uFade = this.fade;
    shader.uniforms.uTintLow = { value: tintLow };
    shader.uniforms.uTintHigh = { value: tintHigh };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${vertexPars}`)
      .replace('#include <color_vertex>', `#include <color_vertex>\n${tint}`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${fragmentPars}`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>\n${color}`,
      );
  }

  private static createGrid(): ChunkGrid {
    const { chunkSize, chunkReach } = SHALLOWS;
    const world = Math.max(TERRAIN.width, TERRAIN.depth);
    return {
      size: chunkSize,
      perSide: Math.ceil(world / chunkSize),
      half: world / 2,
      reach: chunkReach,
    };
  }

  private static stoneGeometry(model: GLTF): THREE.BufferGeometry {
    const [mesh] = collectMeshes(model);
    if (!mesh) throw new Error('Stone model has no mesh');
    const geometry = mesh.geometry.clone();
    geometry.applyMatrix4(mesh.matrixWorld);
    for (const name of Object.keys(geometry.attributes)) {
      if (!Shallows.KEPT_ATTRIBUTES.includes(name)) {
        geometry.deleteAttribute(name);
      }
    }
    geometry.center();
    if (!geometry.hasAttribute('normal')) geometry.computeVertexNormals();
    return geometry;
  }

  private static weedGeometries(model: GLTF): THREE.BufferGeometry[] {
    return collectMeshes(model)
      .sort((first, second) => first.name.localeCompare(second.name))
      .map((mesh) => {
        const geometry = mesh.geometry.clone();
        const source = geometry.getAttribute('color');
        const bend = new Float32Array(source.count);
        for (let i = 0; i < bend.length; i++) bend[i] = source.getX(i);
        geometry.deleteAttribute('color');
        geometry.setAttribute('aBend', new THREE.BufferAttribute(bend, 1));
        return geometry;
      });
  }

  private static splitStones(
    placement: PlacementSet,
    type: number,
  ): { all: Float32Array; breaking: Float32Array } {
    const rows = placement.types[type] ?? new Float32Array();
    const fields = Shallows.STONE_FIELDS;
    const size = Shallows.MATRIX_SIZE;
    const count = rows.length / fields;
    const breaks = (row: number): boolean =>
      (rows[row * fields + size] ?? 0) > 0.5;
    let breakingCount = 0;
    for (let i = 0; i < count; i++) if (breaks(i)) breakingCount++;
    const all = new Float32Array(count * size);
    const breaking = new Float32Array(breakingCount * size);
    let next = 0;
    for (let i = 0; i < count; i++) {
      const matrix = rows.subarray(i * fields, i * fields + size);
      all.set(matrix, i * size);
      if (breaks(i)) breaking.set(matrix, next++ * size);
    }
    return { all, breaking };
  }

  private static sum(
    windows: readonly ChunkWindow[],
    pick: (window: ChunkWindow) => number,
  ): number {
    return windows.reduce((total, window) => total + pick(window), 0);
  }
}
