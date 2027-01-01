import * as THREE from 'three';
import { GRASS } from '../../../Config/grass';
import { GROUND_COVER } from '../../../Config/groundCover';
import { WIND } from '../../../Config/wind';
import field from '../../../Shaders/Grass/field.glsl';
import begin from '../../../Shaders/Patches/GroundCover/begin.glsl';
import beginNormal from '../../../Shaders/Patches/GroundCover/beginNormal.glsl';
import color from '../../../Shaders/Patches/GroundCover/color.glsl';
import fragmentPars from '../../../Shaders/Patches/GroundCover/fragmentPars.glsl';
import normalBegin from '../../../Shaders/Patches/GroundCover/normalBegin.glsl';
import vertexPars from '../../../Shaders/Patches/GroundCover/vertexPars.glsl';
import type { GrassUniforms } from '../../../Types/grass';
import type {
  GroundCoverKindName,
  GroundCoverParams,
  GroundCoverSetup,
} from '../../../Types/groundCover';
import { collectMeshes } from '../Placement/modelGeometry';
import DeepForestGate from './DeepForestGate';

interface GroundCoverKind {
  readonly name: GroundCoverKindName;
  readonly material: THREE.MeshLambertMaterial;
  readonly uniforms: GrassUniforms;
  readonly meshes: THREE.Mesh<THREE.InstancedBufferGeometry>[];
  readonly rows: Float32Array[]; // placement rows per shape, seed x at field 2
  readonly needsForest: boolean;
  readonly deepOnly: boolean;
}

import type { SeasonGroundCoverKind } from '../../../Types/seasons';
import type { WindState } from '../../../Types/wind';

export default class GroundCover {
  private static readonly FIELD_COUNT = 6; // offset x, z, seed x, y, z, w
  private static readonly SEED_FIELD = 2;

  private readonly grassUniforms: GrassUniforms;
  private readonly sharedUniforms: GrassUniforms;
  private readonly kinds: GroundCoverKind[];
  private readonly deepGate: DeepForestGate;
  private readonly rowsCenter: THREE.Vector2; // grass centre the drawn rows were picked around
  private coverTime: number;
  private forestOn: boolean;
  private deepNear: boolean;
  private reachScale: number; // fade radius over the config one, follows the grass reach

  public readonly params: GroundCoverParams;
  public readonly group: THREE.Group;

  public constructor(setup: GroundCoverSetup) {
    this.grassUniforms = setup.grassUniforms;
    this.sharedUniforms = {
      uCoverTime: { value: 0 },
      uCoverWindSpeed: { value: 0 },
      uGrassBaseHeight: { value: GroundCover.grassBaseHeight() },
    };
    this.params = GroundCover.defaultParams();
    this.group = new THREE.Group();
    this.kinds = [];
    this.setKinds(setup);
    this.deepGate = new DeepForestGate(
      setup.forestCover,
      setup.forestCoverSize,
      GROUND_COVER.fadeRadius,
      GROUND_COVER.deepForestThreshold,
    );
    this.rowsCenter = new THREE.Vector2();
    this.coverTime = 0;
    this.forestOn = true;
    this.deepNear = true;
    this.reachScale = 1;
    this.applyParams();
  }

  public get drawnCount(): number {
    let count = 0;
    for (const kind of this.kinds) {
      for (const mesh of kind.meshes) {
        if (mesh.visible) count += mesh.geometry.instanceCount;
      }
    }
    return count;
  }

  public applyParams(): void {
    const { params } = this;
    for (const kind of this.kinds) {
      const kindParams = params.kinds[kind.name];
      const { uniforms } = kind;
      (uniforms.uKind?.value as THREE.Vector2).x = params.fadeRadius;
      const set = (name: string, value: number): void => {
        const uniform = uniforms[name];
        if (uniform) uniform.value = value;
      };
      set('uShow', kindParams.show);
      set('uSway', kindParams.sway);
      set('uPush', params.pushRadius);
      const { colors } = kindParams;
      (uniforms.uStemColor?.value as THREE.Color).copy(colors.stem);
      (uniforms.uPetalA?.value as THREE.Color).copy(colors.petalA);
      (uniforms.uPetalB?.value as THREE.Color).copy(colors.petalB);
      (uniforms.uPetalC?.value as THREE.Color).copy(colors.petalC);
      (uniforms.uPetalD?.value as THREE.Color).copy(colors.petalD);
      (uniforms.uCenterColor?.value as THREE.Color).copy(colors.center);
    }
    this.applyVisibility();
  }

  public applySeason(
    season: Readonly<Record<GroundCoverKindName, SeasonGroundCoverKind>>,
  ): void {
    for (const kind of this.kinds) {
      const look = season[kind.name];
      const { colors } = this.params.kinds[kind.name];
      this.params.kinds[kind.name].show = look.show;
      if (look.stemColor !== undefined) colors.stem.setHex(look.stemColor);
      if (look.petalAColor !== undefined)
        colors.petalA.setHex(look.petalAColor);
      if (look.petalBColor !== undefined)
        colors.petalB.setHex(look.petalBColor);
      if (look.petalCColor !== undefined)
        colors.petalC.setHex(look.petalCColor);
      if (look.petalDColor !== undefined)
        colors.petalD.setHex(look.petalDColor);
      if (look.centerColor !== undefined)
        colors.center.setHex(look.centerColor);
    }
    this.applyParams();
  }

  public setReachScale(scale: number): void {
    this.reachScale = scale;
    this.params.fadeRadius = GroundCover.baseFadeRadius() * scale;
    this.applyParams();
  }

  public resetParams(): void {
    const defaults = GroundCover.defaultParams();
    this.params.fadeRadius = defaults.fadeRadius * this.reachScale;
    this.params.pushRadius = defaults.pushRadius;
    for (const kind of this.kinds) {
      const target = this.params.kinds[kind.name];
      const source = defaults.kinds[kind.name];
      target.show = source.show;
      target.sway = source.sway;
      for (const key of Object.keys(
        source.colors,
      ) as (keyof typeof source.colors)[]) {
        target.colors[key].copy(source.colors[key]);
      }
    }
    this.applyParams();
  }

  public update(delta: number, forestOn: boolean, wind: WindState): void {
    this.coverTime = (this.coverTime + delta) % WIND.timeWrap;
    (this.sharedUniforms.uCoverTime as THREE.IUniform<number>).value =
      this.coverTime;
    (this.sharedUniforms.uCoverWindSpeed as THREE.IUniform<number>).value =
      wind.speed * GRASS.wind.speedScale;

    const center = this.grassUniforms.uGrassCenter?.value as THREE.Vector2;
    const deepNear = this.deepGate.isNear(center.x, center.y);
    if (forestOn !== this.forestOn || deepNear !== this.deepNear) {
      this.forestOn = forestOn;
      this.deepNear = deepNear;
      this.applyVisibility();
      return;
    }
    const moved = center.distanceTo(this.rowsCenter);
    if (moved > GROUND_COVER.reachMargin) this.pickRows();
  }

  public destroy(): void {
    for (const kind of this.kinds) {
      for (const mesh of kind.meshes) mesh.geometry.dispose();
      kind.material.dispose();
    }
    this.group.removeFromParent();
  }

  private setKinds(setup: GroundCoverSetup): void {
    const names = Object.keys(GROUND_COVER.kinds) as GroundCoverKindName[];
    let set = 0;
    for (const name of names) {
      const config = GROUND_COVER.kinds[name];
      const uniforms = GroundCover.createKindUniforms(name);
      const material = this.createMaterial(name, config.define, uniforms);
      const shapes = collectMeshes(setup.models[name]).sort((a, b) =>
        a.name.localeCompare(b.name),
      );
      let topHeight = 0;
      const meshes: THREE.Mesh<THREE.InstancedBufferGeometry>[] = [];
      const placed: Float32Array[] = [];
      for (const shape of shapes) {
        const rows = setup.placement.types[set++] ?? new Float32Array();
        const geometry = GroundCover.createGeometry(shape.geometry, rows);
        topHeight = Math.max(topHeight, GroundCover.topOf(shape.geometry));
        const mesh = new THREE.Mesh(geometry, material);
        mesh.name = shape.name;
        mesh.frustumCulled = false;
        mesh.castShadow = false;
        mesh.receiveShadow = true;
        this.group.add(mesh);
        meshes.push(mesh);
        placed.push(rows);
      }
      if (config.fitGrass > 0) {
        (uniforms.uFit?.value as THREE.Vector3).z = topHeight;
      }
      this.kinds.push({
        name,
        material,
        uniforms,
        meshes,
        rows: placed,
        needsForest: config.needsForest,
        deepOnly: config.deepOnly,
      });
    }
  }

  private createMaterial(
    name: GroundCoverKindName,
    define: string,
    uniforms: GrassUniforms,
  ): THREE.MeshLambertMaterial {
    const material = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
    material.defines = { [define]: '' };
    material.onBeforeCompile = (shader) => {
      Object.assign(
        shader.uniforms,
        this.grassUniforms,
        this.sharedUniforms,
        uniforms,
      );
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>\n${field}\n${vertexPars}`,
        )
        .replace('#include <beginnormal_vertex>', beginNormal)
        .replace('#include <begin_vertex>', begin);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\n${fragmentPars}`)
        .replace('#include <color_fragment>', color)
        .replace('#include <normal_fragment_begin>', normalBegin);
    };
    material.customProgramCacheKey = () => `groundCover${name}`;
    return material;
  }

  private applyVisibility(): void {
    for (const kind of this.kinds) {
      const shown = this.params.kinds[kind.name].show > 0.01;
      const forest = !kind.needsForest || this.forestOn;
      const deep = !kind.deepOnly || this.deepNear;
      for (const mesh of kind.meshes) mesh.visible = shown && forest && deep;
    }
    this.pickRows();
  }

  private pickRows(): void {
    const center = this.grassUniforms.uGrassCenter?.value as THREE.Vector2;
    const reach = this.params.fadeRadius + GROUND_COVER.reachMargin;
    this.rowsCenter.copy(center);
    for (const kind of this.kinds) {
      const { show } = this.params.kinds[kind.name];
      kind.meshes.forEach((mesh, shape) => {
        const rows = kind.rows[shape];
        if (!rows || !mesh.visible) return;
        GroundCover.writeNearRows(mesh.geometry, rows, show, center, reach);
      });
    }
  }

  private static writeNearRows(
    geometry: THREE.InstancedBufferGeometry,
    rows: Float32Array,
    show: number,
    center: THREE.Vector2,
    reach: number,
  ): void {
    const { data } = geometry.getAttribute(
      'instanceOffset',
    ) as THREE.InterleavedBufferAttribute;
    const fields = GroundCover.FIELD_COUNT;
    const end = GroundCover.countBelow(rows, show) * fields;
    const reachSq = reach * reach;
    let written = 0;
    for (let start = 0; start < end; start += fields) {
      const x = GroundCover.wrap((rows[start] ?? 0) - center.x);
      const z = GroundCover.wrap((rows[start + 1] ?? 0) - center.y);
      if (x * x + z * z > reachSq) continue;
      for (let i = 0; i < fields; i++)
        data.array[written + i] = rows[start + i] ?? 0;
      written += fields;
    }
    geometry.instanceCount = written / fields;
    if (written === 0) return;
    data.clearUpdateRanges();
    data.addUpdateRange(0, written);
    data.needsUpdate = true;
  }

  private static wrap(offset: number): number {
    const tile = GROUND_COVER.tileSize;
    return THREE.MathUtils.euclideanModulo(offset + tile / 2, tile) - tile / 2;
  }

  private static createGeometry(
    source: THREE.BufferGeometry,
    rows: Float32Array,
  ): THREE.InstancedBufferGeometry {
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.index = source.index;
    const position = source.getAttribute('position');
    const colors = source.getAttribute('color');
    const top = GroundCover.topOf(source);
    const plant = new Float32Array(position.count * 3);
    for (let i = 0; i < position.count; i++) {
      plant[i * 3] = Math.round(colors.getX(i) * 2);
      plant[i * 3 + 1] = Math.max(0, position.getY(i)) / top;
      plant[i * 3 + 2] = colors.getY(i);
    }
    geometry.setAttribute('position', position);
    geometry.setAttribute('plant', new THREE.BufferAttribute(plant, 3));

    const instances = new THREE.InstancedInterleavedBuffer(
      rows.slice(),
      GroundCover.FIELD_COUNT,
    );
    instances.setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute(
      'instanceOffset',
      new THREE.InterleavedBufferAttribute(instances, 2, 0),
    );
    geometry.setAttribute(
      'instanceSeed',
      new THREE.InterleavedBufferAttribute(instances, 4, 2),
    );
    geometry.instanceCount = 0;
    return geometry;
  }

  private static topOf(geometry: THREE.BufferGeometry): number {
    const position = geometry.getAttribute('position');
    let top = 1e-4;
    for (let i = 0; i < position.count; i++) {
      top = Math.max(top, position.getY(i));
    }
    return top;
  }

  private static countBelow(rows: Float32Array, limit: number): number {
    let low = 0;
    let high = rows.length / GroundCover.FIELD_COUNT;
    while (low < high) {
      const middle = (low + high) >> 1;
      const seed =
        rows[middle * GroundCover.FIELD_COUNT + GroundCover.SEED_FIELD] ?? 0;
      if (seed < limit) low = middle + 1;
      else high = middle;
    }
    return low;
  }

  private static grassBaseHeight(): number {
    const spacing = GRASS.tileSize / GRASS.bladesPerAxis;
    return (
      spacing *
      GRASS.blade.heightRatio *
      (1 - GRASS.blade.heightRandomness * 0.5)
    );
  }

  private static createKindUniforms(name: GroundCoverKindName): GrassUniforms {
    const config = GROUND_COVER.kinds[name];
    const tile = GROUND_COVER.tileSize;
    return {
      uShow: { value: config.show },
      uKind: {
        value: new THREE.Vector2(
          Math.min(GROUND_COVER.fadeRadius, tile * 0.48),
          tile,
        ),
      },
      uPatch: { value: new THREE.Vector4(...config.patch) },
      uZone: { value: new THREE.Vector3(...config.zone) },
      uPatchOffset: { value: new THREE.Vector2(...config.patchOffset) },
      uColorNoise: { value: config.colorNoise },
      uFit: { value: new THREE.Vector3(config.fitGrass, config.fitAdd, 0) },
      uSway: { value: config.sway },
      uPush: { value: GROUND_COVER.pushRadius },
      uPetalMix: { value: config.petalMix },
      uStemColor: { value: new THREE.Color() },
      uPetalA: { value: new THREE.Color() },
      uPetalB: { value: new THREE.Color() },
      uPetalC: { value: new THREE.Color() },
      uPetalD: { value: new THREE.Color() },
      uCenterColor: { value: new THREE.Color() },
    };
  }

  private static baseFadeRadius(): number {
    return Math.min(GROUND_COVER.fadeRadius, GROUND_COVER.tileSize * 0.48);
  }

  private static defaultParams(): GroundCoverParams {
    const names = Object.keys(GROUND_COVER.kinds) as GroundCoverKindName[];
    const kinds = Object.fromEntries(
      names.map((name) => {
        const { show, sway, colors } = GROUND_COVER.kinds[name];
        return [
          name,
          {
            show,
            sway,
            colors: {
              stem: new THREE.Color(colors.stem),
              petalA: new THREE.Color(colors.petalA),
              petalB: new THREE.Color(colors.petalB),
              petalC: new THREE.Color(colors.petalC),
              petalD: new THREE.Color(colors.petalD),
              center: new THREE.Color(colors.center),
            },
          },
        ];
      }),
    ) as GroundCoverParams['kinds'];
    return {
      fadeRadius: GroundCover.baseFadeRadius(),
      pushRadius: GROUND_COVER.pushRadius,
      kinds,
    };
  }
}
