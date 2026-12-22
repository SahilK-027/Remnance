import * as THREE from 'three';
import { CROWN_FIELD, LEAF_FIELD } from '../../../Config/placement';
import { TREE_CROWNS } from '../../../Config/treeCrowns';
import { WATER } from '../../../Config/water';
import type { LeafParents } from '../../../Types/bushes';
import type { Season } from '../../../Types/seasons';
import type {
  CrownLeafUniforms,
  CrownPalette,
  TreeCrownsSetup,
} from '../../../Types/treeCrowns';
import { castShadowFromFront } from '../../Utils/shadowFront';
import type BushLeafMaterial from '../Bushes/BushLeafMaterial';
import { createLeafTexture } from '../Bushes/leafTexture';
import { LEAF_ROW_FIELDS, unpackLeaves } from '../Bushes/packedLeaves';

export default class TreeCrowns {
  private static readonly LONG_AGO = -1000; // s, a stamp that is grown, or not fading
  private static readonly HIDDEN = -1;

  private readonly leafMaterial: BushLeafMaterial;
  private readonly palettes: readonly CrownPalette[];
  private readonly paletteStart: readonly number[]; // first palette of each tree type
  private readonly crownStart: Uint32Array; // first crown of each cluster, plus one end
  private readonly clusterLevel: Int8Array; // detail level the crowns were thinned to, -1 when unloaded
  private readonly visible: Uint8Array;
  private readonly spawnTimes: Float32Array; // per crown, s on the bush grow clock
  private readonly fadeOutTimes: Float32Array; // per crown, LONG_AGO when not fading
  private readonly slots: Int32Array; // first drawn slot of each crown, -1 when not drawn
  private readonly spheres: Float32Array; // x, y, z and leaf reach per crown
  private readonly frustum: THREE.Frustum;
  private readonly sphere: THREE.Sphere;
  private readonly viewProjection: THREE.Matrix4;
  private readonly skipped: Int32Array; // crowns left out of the drawn list for being out of view
  private skippedCount: number;
  private isCulled: boolean;
  private readonly shadowFocus: THREE.Vector2; // where the shadow-casting crowns were last picked
  private shadowSlots: number; // leading slots that cast shadows
  private readonly fading: number[];
  private readonly leafTexture: THREE.DataTexture;
  private readonly uniforms: CrownLeafUniforms;
  private shakeStart: number; // leaf clock time of the last hit
  private readonly leafIndices: THREE.InstancedBufferAttribute;
  private readonly leafSpawnTimes: THREE.InstancedBufferAttribute;
  private readonly leafFadeOutTimes: THREE.InstancedBufferAttribute;
  private readonly geometry: THREE.InstancedBufferGeometry;
  private readonly material: THREE.ShaderMaterial;
  private readonly depthMaterial: THREE.MeshDepthMaterial;
  private isDirty: boolean;
  private lastRepack: number;

  public readonly mesh: THREE.Mesh;

  public constructor({
    crowns,
    leaves,
    clusterCount,
    leafMaterial,
  }: TreeCrownsSetup) {
    const rows = crowns.types[0] ?? new Float32Array();
    const count = rows.length / crowns.fieldCount;
    if (leaves.count !== count * TREE_CROWNS.leavesPerCrown) {
      throw new Error('Crown leaves do not match the crown count');
    }

    this.leafMaterial = leafMaterial;
    this.palettes = TREE_CROWNS.palettes.flatMap((list) => list ?? []);
    this.paletteStart = TreeCrowns.paletteStarts();
    this.crownStart = TreeCrowns.findCrownStarts(
      rows,
      crowns.fieldCount,
      clusterCount,
    );
    this.clusterLevel = new Int8Array(clusterCount).fill(TreeCrowns.HIDDEN);
    this.visible = new Uint8Array(count);
    this.spawnTimes = new Float32Array(count).fill(TreeCrowns.LONG_AGO);
    this.fadeOutTimes = new Float32Array(count).fill(TreeCrowns.LONG_AGO);
    this.slots = new Int32Array(count).fill(-1);
    this.frustum = new THREE.Frustum();
    this.sphere = new THREE.Sphere();
    this.viewProjection = new THREE.Matrix4();
    this.skipped = new Int32Array(count);
    this.skippedCount = 0;
    this.isCulled = false;
    this.shadowFocus = new THREE.Vector2(Infinity, Infinity);
    this.shadowSlots = 0;
    this.fading = [];
    const leafRows = unpackLeaves(
      leaves,
      TreeCrowns.parents(rows, crowns.fieldCount),
    );
    this.spheres = TreeCrowns.boundCrowns(rows, crowns.fieldCount, leafRows);
    this.leafTexture = createLeafTexture(
      leafRows,
      LEAF_ROW_FIELDS,
      this.leafPalettes(rows, crowns.fieldCount),
    );
    this.uniforms = this.createUniforms();
    this.shakeStart = 0;
    const leafCount = count * TREE_CROWNS.leavesPerCrown;
    this.leafIndices = TreeCrowns.slotAttribute(leafCount);
    this.leafSpawnTimes = TreeCrowns.slotAttribute(leafCount);
    this.leafFadeOutTimes = TreeCrowns.slotAttribute(leafCount);
    this.geometry = this.createGeometry();
    const materials = leafMaterial.createCrownMaterials(
      this.uniforms,
      this.palettes.length,
    );
    this.material = materials.material;
    this.depthMaterial = materials.depthMaterial;
    this.isDirty = false;
    this.lastRepack = -Infinity;
    this.mesh = this.createMesh();
  }

  public get count(): number {
    return this.visible.length;
  }

  public get drawnLeafCount(): number {
    return this.geometry.instanceCount;
  }

  public paletteOf(type: number, variant: number): number {
    const list = TREE_CROWNS.palettes[type];
    if (!list) return -1;
    return (
      (this.paletteStart[type] ?? 0) + (variant < list.length ? variant : 0)
    );
  }

  public writeRamp(palette: number, out: Float32Array, offset: number): void {
    const { uCrownShadow, uCrownMid, uCrownHighlight } = this.uniforms;
    [uCrownShadow, uCrownMid, uCrownHighlight].forEach((uniform, index) => {
      uniform.value[palette]?.toArray(out, offset + index * 3);
    });
  }

  public applySeason(from: Season, to: Season, blend: number): void {
    const { uCrownShadow, uCrownMid, uCrownHighlight } = this.uniforms;
    this.palettes.forEach((palette, index) => {
      const start = palette[from];
      const end = palette[to];
      TreeCrowns.blend(
        uCrownShadow.value[index],
        start.shadow,
        end.shadow,
        blend,
      );
      TreeCrowns.blend(uCrownMid.value[index], start.mid, end.mid, blend);
      TreeCrowns.blend(
        uCrownHighlight.value[index],
        start.highlight,
        end.highlight,
        blend,
      );
    });
  }

  public showLevel(cluster: number, level: number, isWarm: boolean): void {
    if (this.clusterLevel[cluster] === level) return;

    this.clusterLevel[cluster] = level;
    const share = TREE_CROWNS.levelShare[level] ?? 1;
    const now = isWarm ? this.leafMaterial.growTime : TreeCrowns.LONG_AGO;
    const start = this.crownStart[cluster] ?? 0;
    const end = this.crownStart[cluster + 1] ?? 0;
    for (let crown = start; crown < end; crown++) {
      const index = crown - start;
      const kept = Math.floor((index + 1) * share) > Math.floor(index * share);
      if (kept) this.show(crown, now);
      else this.fadeOut(crown, now);
    }
  }

  public unload(cluster: number): void {
    if (this.clusterLevel[cluster] === TreeCrowns.HIDDEN) return;

    this.clusterLevel[cluster] = TreeCrowns.HIDDEN;
    const end = this.crownStart[cluster + 1] ?? 0;
    for (let crown = this.crownStart[cluster] ?? 0; crown < end; crown++) {
      this.hide(crown);
    }
  }

  public shake(x: number, z: number): void {
    this.uniforms.uCrownShake.value.set(x, z, 0, 1);
    this.shakeStart = this.leafMaterial.growTime;
  }

  public cull(camera: THREE.Camera | null): void {
    this.isCulled = camera !== null;
    if (camera) {
      this.viewProjection
        .copy(camera.matrixWorld)
        .invert()
        .premultiply(camera.projectionMatrix);
      this.frustum.setFromProjectionMatrix(this.viewProjection);
    }
    if (this.isMissingCrowns()) this.repack();
  }

  public update(focus: THREE.Vector3): void {
    const now = this.leafMaterial.growTime;
    this.updateShake(now);
    this.dropFaded(now);
    const movedX = focus.x - this.shadowFocus.x;
    const movedZ = focus.z - this.shadowFocus.y;
    if (movedX * movedX + movedZ * movedZ >= TREE_CROWNS.shadowStep ** 2) {
      this.shadowFocus.set(focus.x, focus.z);
      this.isDirty = true;
    }
    if (!this.isDirty || now - this.lastRepack < TREE_CROWNS.repackGap) return;
    this.lastRepack = now;
    this.repack();
  }

  public destroy(): void {
    this.mesh.removeFromParent();
    this.geometry.dispose();
    this.material.dispose();
    this.depthMaterial.dispose();
    this.leafTexture.dispose();
  }

  private show(crown: number, spawnTime: number): void {
    if ((this.fadeOutTimes[crown] ?? 0) > TreeCrowns.LONG_AGO) {
      this.cancelFade(crown);
      return;
    }
    if (this.visible[crown]) return;
    this.visible[crown] = 1;
    this.spawnTimes[crown] = spawnTime;
    this.isDirty = true;
  }

  private fadeOut(crown: number, now: number): void {
    if (!this.visible[crown]) return;
    if ((this.fadeOutTimes[crown] ?? 0) > TreeCrowns.LONG_AGO) return;
    this.fadeOutTimes[crown] = now;
    this.fading.push(crown);
    this.writeFadeOut(crown, now);
  }

  private hide(crown: number): void {
    if ((this.fadeOutTimes[crown] ?? 0) > TreeCrowns.LONG_AGO) {
      this.fadeOutTimes[crown] = TreeCrowns.LONG_AGO;
    }
    if (!this.visible[crown]) return;
    this.visible[crown] = 0;
    this.isDirty = true;
  }

  private cancelFade(crown: number): void {
    this.fadeOutTimes[crown] = TreeCrowns.LONG_AGO;
    this.writeFadeOut(crown, TreeCrowns.LONG_AGO);
  }

  private writeFadeOut(crown: number, time: number): void {
    const slot = this.slots[crown] ?? -1;
    if (slot < 0) return;
    const { leavesPerCrown } = TREE_CROWNS;
    const times = this.leafFadeOutTimes.array;
    for (let leaf = 0; leaf < leavesPerCrown; leaf++) times[slot + leaf] = time;
    this.leafFadeOutTimes.addUpdateRange(slot, leavesPerCrown);
    this.leafFadeOutTimes.needsUpdate = true;
  }

  private dropFaded(now: number): void {
    let kept = 0;
    for (const crown of this.fading) {
      const started = this.fadeOutTimes[crown] ?? TreeCrowns.LONG_AGO;
      if (started <= TreeCrowns.LONG_AGO) continue;
      if (now - started >= TREE_CROWNS.dropAfter) {
        this.fadeOutTimes[crown] = TreeCrowns.LONG_AGO;
        this.visible[crown] = 0;
        this.isDirty = true;
      } else {
        this.fading[kept++] = crown;
      }
    }
    this.fading.length = kept;
  }

  private repack(): void {
    this.isDirty = false;
    this.skippedCount = 0;
    const nearSlots = this.writeCrowns(0, true);
    this.shadowSlots = nearSlots;
    const slot = this.writeCrowns(nearSlots, false);
    this.geometry.instanceCount = slot;
    for (const attribute of [
      this.leafIndices,
      this.leafSpawnTimes,
      this.leafFadeOutTimes,
    ]) {
      attribute.clearUpdateRanges();
      attribute.addUpdateRange(0, slot);
      attribute.needsUpdate = true;
    }
  }

  private writeCrowns(firstSlot: number, near: boolean): number {
    const { leavesPerCrown, shadowRadius } = TREE_CROWNS;
    const indices = this.leafIndices.array;
    const spawnTimes = this.leafSpawnTimes.array;
    const fadeOutTimes = this.leafFadeOutTimes.array;
    const radiusSquared = shadowRadius * shadowRadius;
    let slot = firstSlot;
    for (let crown = 0; crown < this.visible.length; crown++) {
      if (!this.visible[crown]) {
        this.slots[crown] = -1;
        continue;
      }
      const dx = (this.spheres[crown * 4] ?? 0) - this.shadowFocus.x;
      const dz = (this.spheres[crown * 4 + 2] ?? 0) - this.shadowFocus.y;
      const isNear = dx * dx + dz * dz < radiusSquared;
      if (isNear !== near) continue;
      if (!near && !this.isInView(crown, TREE_CROWNS.viewSlack)) {
        this.slots[crown] = -1;
        this.skipped[this.skippedCount++] = crown;
        continue;
      }
      this.slots[crown] = slot;
      const spawnTime = this.spawnTimes[crown] ?? TreeCrowns.LONG_AGO;
      const fadeOutTime = this.fadeOutTimes[crown] ?? TreeCrowns.LONG_AGO;
      const firstLeaf = crown * leavesPerCrown;
      for (let leaf = 0; leaf < leavesPerCrown; leaf++) {
        indices[slot] = firstLeaf + leaf;
        spawnTimes[slot] = spawnTime;
        fadeOutTimes[slot] = fadeOutTime;
        slot++;
      }
    }
    return slot;
  }

  private isMissingCrowns(): boolean {
    for (let index = 0; index < this.skippedCount; index++) {
      if (this.isInView(this.skipped[index] ?? 0, 0)) return true;
    }
    return false;
  }

  private isInView(crown: number, slack: number): boolean {
    if (!this.isCulled) return true;
    const { sphere, spheres } = this;
    const y = spheres[crown * 4 + 1] ?? 0;
    sphere.center.set(spheres[crown * 4] ?? 0, y, spheres[crown * 4 + 2] ?? 0);
    sphere.radius = (spheres[crown * 4 + 3] ?? 0) + slack;
    if (this.frustum.intersectsSphere(sphere)) return true;
    sphere.center.y = 2 * WATER.level - y;
    return this.frustum.intersectsSphere(sphere);
  }

  private updateShake(now: number): void {
    const shake = this.uniforms.uCrownShake.value;
    if (shake.w <= 0) return;
    shake.z = now - this.shakeStart;
    if (shake.z > TREE_CROWNS.shake.life) shake.w = 0;
  }

  private createUniforms(): CrownLeafUniforms {
    const colors = (): THREE.Color[] =>
      this.palettes.map(() => new THREE.Color());
    return {
      uLeaves: { value: this.leafTexture },
      uCrownWind: { value: TREE_CROWNS.windMult },
      uCrownShake: { value: new THREE.Vector4() },
      uCrownShakeShape: {
        value: new THREE.Vector4(
          TREE_CROWNS.shake.radius,
          TREE_CROWNS.shake.amount,
          TREE_CROWNS.shake.rate,
          TREE_CROWNS.shake.decay,
        ),
      },
      uCrownShadow: { value: colors() },
      uCrownMid: { value: colors() },
      uCrownHighlight: { value: colors() },
    };
  }

  private createGeometry(): THREE.InstancedBufferGeometry {
    const plane = new THREE.PlaneGeometry(1, 1);
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.setIndex(plane.getIndex());
    geometry.setAttribute('position', plane.getAttribute('position'));
    geometry.setAttribute('uv', plane.getAttribute('uv'));
    geometry.setAttribute('leafIndex', this.leafIndices);
    geometry.setAttribute('leafSpawnT', this.leafSpawnTimes);
    geometry.setAttribute('leafFadeOutT', this.leafFadeOutTimes);
    plane.dispose();
    geometry.instanceCount = 0;
    return geometry;
  }

  private createMesh(): THREE.Mesh {
    const mesh = new THREE.Mesh(this.geometry, this.material);
    mesh.name = 'TreeCrowns';
    mesh.customDepthMaterial = this.depthMaterial;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    castShadowFromFront(mesh, this.geometry, () => this.shadowSlots);
    return mesh;
  }

  private static findCrownStarts(
    rows: Float32Array,
    fieldCount: number,
    clusterCount: number,
  ): Uint32Array {
    const count = rows.length / fieldCount;
    const starts = new Uint32Array(clusterCount + 1);
    for (let crown = 0; crown < count; crown++) {
      const cluster = rows[crown * fieldCount + CROWN_FIELD.cluster] ?? 0;
      starts[cluster + 1] = crown + 1;
    }
    for (let cluster = 1; cluster <= clusterCount; cluster++) {
      starts[cluster] = Math.max(
        starts[cluster] ?? 0,
        starts[cluster - 1] ?? 0,
      );
    }
    return starts;
  }

  private leafPalettes(rows: Float32Array, fieldCount: number): Float32Array {
    const { leavesPerCrown } = TREE_CROWNS;
    const count = rows.length / fieldCount;
    const palettes = new Float32Array(count * leavesPerCrown);
    for (let crown = 0; crown < count; crown++) {
      const row = crown * fieldCount;
      const palette = this.paletteOf(
        rows[row + CROWN_FIELD.type] ?? 0,
        rows[row + CROWN_FIELD.variant] ?? 0,
      );
      palettes.fill(
        Math.max(palette, 0),
        crown * leavesPerCrown,
        (crown + 1) * leavesPerCrown,
      );
    }
    return palettes;
  }

  private static paletteStarts(): number[] {
    const starts: number[] = [];
    let start = 0;
    for (const list of TREE_CROWNS.palettes) {
      starts.push(start);
      start += list?.length ?? 0;
    }
    return starts;
  }

  private static boundCrowns(
    rows: Float32Array,
    fieldCount: number,
    leafRows: Float32Array,
  ): Float32Array {
    const { leavesPerCrown, swayReach } = TREE_CROWNS;
    const count = rows.length / fieldCount;
    const spheres = new Float32Array(count * 4);
    for (let crown = 0; crown < count; crown++) {
      const x = rows[crown * fieldCount + CROWN_FIELD.x] ?? 0;
      const y = rows[crown * fieldCount + CROWN_FIELD.y] ?? 0;
      const z = rows[crown * fieldCount + CROWN_FIELD.z] ?? 0;
      let reach = 0;
      for (let leaf = 0; leaf < leavesPerCrown; leaf++) {
        const row = (crown * leavesPerCrown + leaf) * LEAF_ROW_FIELDS;
        const distance = Math.hypot(
          (leafRows[row + LEAF_FIELD.x] ?? 0) - x,
          (leafRows[row + LEAF_FIELD.y] ?? 0) - y,
          (leafRows[row + LEAF_FIELD.z] ?? 0) - z,
        );
        const corner = (leafRows[row + LEAF_FIELD.size] ?? 0) * Math.SQRT1_2;
        reach = Math.max(reach, distance + corner);
      }
      spheres.set([x, y, z, reach + swayReach], crown * 4);
    }
    return spheres;
  }

  private static parents(rows: Float32Array, fieldCount: number): LeafParents {
    const count = rows.length / fieldCount;
    const centers = new Float32Array(count * 3);
    const scales = new Float32Array(count * 3);
    for (let crown = 0; crown < count; crown++) {
      const row = crown * fieldCount;
      const scale = rows[row + CROWN_FIELD.scale] ?? 0;
      centers[crown * 3] = rows[row + CROWN_FIELD.x] ?? 0;
      centers[crown * 3 + 1] = rows[row + CROWN_FIELD.y] ?? 0;
      centers[crown * 3 + 2] = rows[row + CROWN_FIELD.z] ?? 0;
      scales.fill(scale, crown * 3, crown * 3 + 3);
    }
    return {
      centers,
      scales,
      leavesPerParent: TREE_CROWNS.leavesPerCrown,
    };
  }

  private static slotAttribute(count: number): THREE.InstancedBufferAttribute {
    return new THREE.InstancedBufferAttribute(
      new Float32Array(count),
      1,
    ).setUsage(THREE.DynamicDrawUsage);
  }

  private static blend(
    target: THREE.Color | undefined,
    from: readonly [number, number, number],
    to: readonly [number, number, number],
    share: number,
  ): void {
    target?.setRGB(
      THREE.MathUtils.lerp(from[0], to[0], share),
      THREE.MathUtils.lerp(from[1], to[1], share),
      THREE.MathUtils.lerp(from[2], to[2], share),
    );
  }
}
