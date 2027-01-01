import * as THREE from 'three';
import { PHYSICS } from '../../../Config/physics';
import { PLACEMENT_FIELD } from '../../../Config/placement';
import { TREES } from '../../../Config/trees';
import { WIND } from '../../../Config/wind';
import type { CrownHit, TrunkHit } from '../../../Types/archery';
import type { BurnUniforms, PlantSpot } from '../../../Types/fire';
import type { PlacementSet } from '../../../Types/placement';
import type { Season } from '../../../Types/seasons';
import type {
  TreeSharedUniforms,
  TreesParams,
  TreesSetup,
} from '../../../Types/trees';
import type { WindState } from '../../../Types/wind';
import InstanceBatch from '../Placement/InstanceBatch';
import type InstanceView from '../Placement/InstanceView';
import PointGrid from '../Placement/PointGrid';
import { placementMatrices } from '../Placement/placementMatrices';
import type HeightField from '../Terrain/HeightField';
import StoryPines from './StoryPines';
import TreeBends from './TreeBends';
import TreeClusters from './TreeClusters';
import TreeColliders from './TreeColliders';
import type TreeCrowns from './TreeCrowns';
import TreeLevelRings from './TreeLevelRings';
import TreeModel from './TreeModel';
import TreeSway from './TreeSway';
import TreeTrunks from './TreeTrunks';

export default class Trees {
  private static readonly HIDDEN = -1;
  private static readonly PINE = 0; // in TREES.types
  private static readonly PALM = 1;
  private static readonly UP = new THREE.Vector3(0, 1, 0);
  public static readonly EMITTER_STRIDE = 5; // x, top, z, radius, crown palette (-1 for none)
  private static readonly LONG_AGO = -1000; // grown and faded in at any grow time
  private static readonly ATTRIBUTES = ['aSpawnT', 'aFadeInT', 'aFadeOutT'];
  private static readonly BEND_ATTRIBUTES = [
    'aBendLean',
    'aBendTop',
    'aBendWay',
  ];
  private static readonly SPAWN = 0;
  private static readonly FADE_IN = 1;
  private static readonly FADE_OUT = 2;
  private static readonly BEND_LEAN = 3;
  private static readonly BEND_TOP = 4;
  private static readonly BEND_WAY = 5;

  private readonly uniforms: TreeSharedUniforms;
  private readonly bends: readonly (TreeBends | null)[]; // per tree type
  private readonly models: TreeModel[][];
  private readonly batches: InstanceBatch[][];
  private readonly clusters: TreeClusters;
  private readonly colliders: TreeColliders;
  private readonly trunks: TreeTrunks;
  private readonly levelRings: TreeLevelRings;
  private readonly crowns: TreeCrowns;
  private readonly sways: readonly TreeSway[]; // per tree type
  private readonly grid: PointGrid;
  private readonly loadedClusters: number[];
  private readonly spawnTimes: Float32Array[];
  private readonly pendingFades: number[];
  private readonly placement: PlacementSet;
  private readonly leafEmitters: readonly boolean[];
  private readonly crownProbe: Float32Array;
  private readonly emitterSearch: {
    x: number;
    z: number;
    reachSq: number;
    out: Float32Array;
    count: number;
  };
  private seasonFrom: Season | null;
  private seasonTo: Season | null;
  private seasonDominantTo: boolean;
  private readonly frustum: THREE.Frustum;
  private readonly viewProjection: THREE.Matrix4;
  private readonly sphere: THREE.Sphere;
  private readonly lean: THREE.Vector3;
  private radius: number;
  private isShowingFar: boolean; // for the boat opening
  private storyPines: StoryPines | null; // only while showing far
  private lastX: number;
  private lastZ: number;
  private hasUpdated: boolean;
  private growTime: number; // never wrapped so spawn stamps stay valid
  private windTime: number;
  private warm: boolean; // false while the first pass fills the world, so nothing grows in

  public readonly params: TreesParams;
  public readonly group: THREE.Group;

  public constructor({
    types,
    placement,
    clusters,
    crowns,
    burn,
    physics,
  }: TreesSetup) {
    if (placement.types.length !== types.length) {
      throw new Error('Tree placement and models have different type counts');
    }

    this.params = Trees.defaultParams();
    this.uniforms = Trees.createUniforms(burn);
    this.bends = types.map(({ bends }) =>
      bends ? new TreeBends(bends) : null,
    );
    this.models = Trees.createModels(types, this.uniforms, this.bends);
    this.batches = Trees.createBatches(this.models, placement);
    this.clusters = new TreeClusters(
      clusters.types[0] ?? new Float32Array(),
      placement,
      this.models.map((levels) => Trees.firstLevel(levels)),
    );
    this.sways = this.createSways(types, placement);
    this.trunks = new TreeTrunks(
      types.map((type) => {
        const first = type.levels[0];
        if (!first) throw new Error('Tree type has no models');
        return first.model;
      }),
      this.models.map((levels) => Trees.firstLevel(levels)),
      placement,
      this.clusters,
      this.bends,
      this.sways,
    );
    this.colliders = new TreeColliders({
      physics,
      placement,
      clusters: this.clusters,
      trunks: this.trunks,
      bends: this.bends,
    });
    this.levelRings = new TreeLevelRings();
    this.crowns = crowns;
    this.grid = new PointGrid(
      this.clusters.positions,
      TREES.streaming.cellSize,
    );
    this.loadedClusters = [];
    this.spawnTimes = Trees.createSpawnTimes(placement);
    this.pendingFades = [];
    this.placement = placement;
    this.leafEmitters = types.map(
      (type) => type.levels[0]?.leafEmitter ?? false,
    );
    this.crownProbe = new Float32Array(
      TREES.crownProbeSize * Trees.EMITTER_STRIDE,
    );
    this.emitterSearch = {
      x: 0,
      z: 0,
      reachSq: 0,
      out: new Float32Array(0),
      count: 0,
    };
    this.seasonFrom = null;
    this.seasonTo = null;
    this.seasonDominantTo = false;
    this.frustum = new THREE.Frustum();
    this.viewProjection = new THREE.Matrix4();
    this.sphere = new THREE.Sphere();
    this.lean = new THREE.Vector3();
    this.radius = this.params.radiusGround;
    this.isShowingFar = false;
    this.storyPines = null;
    this.lastX = 0;
    this.lastZ = 0;
    this.hasUpdated = false;
    this.growTime = 0;
    this.windTime = 0;
    this.warm = false;
    this.group = new THREE.Group();

    this.setMeshes();
  }

  public get totalCount(): number {
    return this.batches.reduce(
      (sum, levels) => sum + Trees.firstLevel(levels).totalCount,
      0,
    );
  }

  public get drawnCount(): number {
    return this.batches.reduce(
      (sum, levels) =>
        sum +
        levels.reduce((levelSum, batch) => levelSum + batch.activeCount, 0),
      0,
    );
  }

  public get loadedClusterCount(): number {
    return this.loadedClusters.length;
  }

  public get colliderCount(): number {
    return this.colliders.count;
  }

  public get crownLeafCount(): number {
    return this.crowns.drawnLeafCount;
  }

  public get loadRadius(): number {
    return this.radius;
  }

  public carryPalm(palm: number, point: THREE.Vector3): THREE.Vector3 {
    return this.carryTree(Trees.PALM, palm, point);
  }

  public carryTree(
    type: number,
    instance: number,
    point: THREE.Vector3,
  ): THREE.Vector3 {
    return this.sways[type]?.carry(instance, point) ?? point;
  }

  public writeCrownRamp(
    palette: number,
    out: Float32Array,
    offset: number,
  ): void {
    this.crowns.writeRamp(palette, out, offset);
  }

  public raycastTrunks(
    origin: THREE.Vector3,
    direction: THREE.Vector3,
    length: number,
    result: TrunkHit,
  ): TrunkHit {
    return this.trunks.raycast(origin, direction, length, result);
  }

  public showColliders(show: boolean): void {
    this.colliders.showView(show);
  }

  public showLevelRings(show: boolean): void {
    this.levelRings.show(show);
  }

  public showFar(heightField: HeightField | null): void {
    this.isShowingFar = heightField !== null;
    this.storyPines?.destroy();
    this.storyPines = null;
    const farthest = this.models[Trees.PINE]?.at(-1);
    if (heightField && farthest) {
      this.storyPines = new StoryPines(
        farthest,
        heightField,
        Trees.ATTRIBUTES,
        Trees.LONG_AGO,
      );
      this.group.add(this.storyPines.mesh);
    }
    this.hasUpdated = false;
    this.warm = false;
  }

  public applyParams(): void {
    this.radius = this.params.radiusGround;
    this.hasUpdated = false;
  }

  public resetParams(): void {
    Object.assign(this.params, Trees.defaultParams());
    this.applyParams();
  }

  public applySeason(from: Season, to: Season, progress: number): void {
    const blend = THREE.MathUtils.clamp(progress, 0, 1);
    this.uniforms.uSeasonBlend.value = blend;
    this.crowns.applySeason(from, to, blend);
    const dominantTo = blend >= 0.5;
    if (
      from === this.seasonFrom &&
      to === this.seasonTo &&
      dominantTo === this.seasonDominantTo
    ) {
      return;
    }
    this.seasonFrom = from;
    this.seasonTo = to;
    this.seasonDominantTo = dominantTo;
    for (const levels of this.models) {
      for (const model of levels) model.applySeason(from, to, blend);
    }
  }

  public crossCrown(
    origin: THREE.Vector3,
    direction: THREE.Vector3,
    length: number,
    result: CrownHit,
  ): boolean {
    const probe = this.crownProbe;
    const middleX = origin.x + direction.x * length * 0.5;
    const middleZ = origin.z + direction.z * length * 0.5;
    const count = this.collectLeafEmitters(
      middleX,
      middleZ,
      length * 0.5 + TREES.crownReach,
      probe,
    );
    let best = Infinity;
    for (let i = 0; i < count; i++) {
      const row = i * Trees.EMITTER_STRIDE;
      const x = probe[row] ?? 0;
      const z = probe[row + 2] ?? 0;
      const radius = (probe[row + 3] ?? 0) * TREES.crownHitShare;
      const y = (probe[row + 1] ?? 0) - radius;
      const along = THREE.MathUtils.clamp(
        (x - origin.x) * direction.x +
          (y - origin.y) * direction.y +
          (z - origin.z) * direction.z,
        0,
        length,
      );
      const nearX = origin.x + direction.x * along;
      const nearY = origin.y + direction.y * along;
      const nearZ = origin.z + direction.z * along;
      const away = (nearX - x) ** 2 + (nearY - y) ** 2 + (nearZ - z) ** 2;
      if (away > radius * radius || along >= best) continue;
      best = along;
      result.point.set(nearX, nearY, nearZ);
      result.crownX = x;
      result.crownZ = z;
    }
    return best !== Infinity;
  }

  public shakeCrown(x: number, z: number): void {
    this.crowns.shake(x, z);
  }

  public collectLeafEmitters(
    x: number,
    z: number,
    reach: number,
    out: Float32Array,
  ): number {
    const search = this.emitterSearch;
    search.x = x;
    search.z = z;
    search.reachSq = reach * reach;
    search.out = out;
    search.count = 0;
    this.grid.forEachNear(
      x,
      z,
      reach + this.clusters.spread,
      this.visitEmitterCluster,
    );
    return search.count;
  }

  public forEachTree(
    x: number,
    z: number,
    reach: number,
    visit: (tree: PlantSpot) => void,
  ): void {
    const { fieldCount } = this.placement;
    this.grid.forEachNear(x, z, reach + this.clusters.spread, (cluster) => {
      this.clusters.forEachMember(cluster, (type, instance) => {
        const rows = this.placement.types[type];
        const model = this.models[type]?.[0];
        if (!rows || !model) return;
        const row = instance * fieldCount;
        const treeX = rows[row + PLACEMENT_FIELD.x] ?? 0;
        const treeZ = rows[row + PLACEMENT_FIELD.z] ?? 0;
        if (Math.hypot(treeX - x, treeZ - z) > reach) return;
        const scale = rows[row + PLACEMENT_FIELD.scale] ?? 1;
        const yaw = rows[row + PLACEMENT_FIELD.yaw] ?? 0;
        const lean = this.leanOf(type, instance, scale, yaw);
        visit({
          crown: TREES.types[type]?.crown ?? 'round',
          x: treeX,
          z: treeZ,
          leanX: lean.x,
          leanZ: lean.z,
          ground: rows[row + PLACEMENT_FIELD.groundY] ?? 0,
          height: model.halfHeight * scale * 2,
          radius: model.radius * scale,
          carry: (point) =>
            this.carryTree(type, instance, point.divideScalar(scale)),
        });
      });
    });
  }

  public prepareRender(view: InstanceView): void {
    for (const [nearest] of this.batches) {
      nearest?.arrange(view, false);
      nearest?.flush();
    }
    this.crowns.arrange(view, this.params.cull);
  }

  public viewFrom(camera: THREE.Camera): void {
    this.cull(camera);
    this.flushBatches();
  }

  public update(
    position: THREE.Vector3,
    camera: THREE.Camera,
    delta: number,
    wind: WindState,
  ): void {
    this.updateClocks(delta, wind);
    this.updateRadius(position.y);
    this.stream(position.x, position.z);
    this.updateTargets(position.x, position.z);
    this.colliders.update(
      position.x,
      position.z,
      PHYSICS.colliderStreaming.radius,
      this.loadedClusters,
      this.warm ? TREES.colliders.budget : Infinity,
    );
    this.cull(camera);
    this.resolveFades();
    this.levelRings.update(position.x, position.z, [
      this.params.near,
      this.params.far,
      this.params.radiusPeak,
    ]);
    this.flushBatches();
    this.crowns.update();
    this.warm = true;
  }

  public destroy(): void {
    this.colliders.destroy();
    this.crowns.destroy();
    this.levelRings.destroy();
    this.storyPines?.destroy();
    for (const levels of this.batches) {
      for (const batch of levels) batch.destroy();
    }
    for (const levels of this.models) {
      for (const model of levels) model.destroy();
    }
    this.group.removeFromParent();
  }

  private readonly loadCluster = (cluster: number): void => {
    if (this.clusters.loaded[cluster]) return;

    this.clusters.loaded[cluster] = 1;
    this.loadedClusters.push(cluster);
    const now = this.stampTime();
    this.clusters.forEachMember(cluster, (type, instance) => {
      const times = this.spawnTimes[type];
      if (times) times[instance] = now;
    });
  };

  private readonly visitEmitterCluster = (cluster: number): void => {
    if (this.clusters.shown[cluster] === Trees.HIDDEN) return;
    this.clusters.forEachMember(cluster, this.visitEmitterTree);
  };

  private readonly visitEmitterTree = (
    type: number,
    instance: number,
  ): void => {
    const search = this.emitterSearch;
    const capacity = search.out.length / Trees.EMITTER_STRIDE;
    if (!this.leafEmitters[type] || search.count >= capacity) return;
    const rows = this.placement.types[type];
    const model = this.models[type]?.[0];
    if (!rows || !model) return;
    const row = instance * this.placement.fieldCount;
    const treeX = rows[row + PLACEMENT_FIELD.x] ?? 0;
    const treeZ = rows[row + PLACEMENT_FIELD.z] ?? 0;
    const dx = treeX - search.x;
    const dz = treeZ - search.z;
    if (dx * dx + dz * dz > search.reachSq) return;
    const scale = rows[row + PLACEMENT_FIELD.scale] ?? 1;
    const ground = rows[row + PLACEMENT_FIELD.groundY] ?? 0;
    const offset = search.count * Trees.EMITTER_STRIDE;
    search.out[offset] = treeX;
    search.out[offset + 1] = ground + model.halfHeight * scale * 2;
    search.out[offset + 2] = treeZ;
    search.out[offset + 3] = model.radius * scale;
    search.out[offset + 4] = this.crowns.paletteOf(
      type,
      rows[row + PLACEMENT_FIELD.leafVariant] ?? 0,
    );
    search.count++;
  };

  private leanOf(
    type: number,
    instance: number,
    scale: number,
    yaw: number,
  ): THREE.Vector3 {
    const lean = this.lean.set(0, TREES.bend.crownFrom, 0);
    this.bends[type]?.apply(instance, lean);
    return lean.multiplyScalar(scale).applyAxisAngle(Trees.UP, yaw);
  }

  private setMeshes(): void {
    for (const levels of this.batches) {
      levels.forEach((batch, level) => {
        batch.mesh.castShadow = level === 0;
        batch.mesh.receiveShadow = false;
        this.group.add(batch.mesh);
      });
    }
    this.group.add(
      this.crowns.mesh,
      this.colliders.group,
      this.levelRings.group,
    );
  }

  private createSways(
    types: TreesSetup['types'],
    { types: placed, fieldCount }: PlacementSet,
  ): TreeSway[] {
    return types.map(
      ({ windStrengthMult }, type) =>
        new TreeSway({
          rows: placed[type] ?? new Float32Array(),
          fieldCount,
          bends: this.bends[type] ?? null,
          height: Trees.firstLevel(this.models[type] ?? []).halfHeight * 2,
          strength: windStrengthMult,
          uniforms: this.uniforms,
        }),
    );
  }

  private updateClocks(delta: number, wind: WindState): void {
    this.growTime += delta;
    this.windTime = (this.windTime + delta) % WIND.timeWrap;
    this.uniforms.uGrowTime.value = this.growTime;
    this.uniforms.uWindTime.value = this.windTime;
    this.uniforms.uWindStrength.value = wind.speed * TREES.wind.speedToAngle;
    this.uniforms.uWindDirection.value.copy(wind.direction);
  }

  private stampTime(): number {
    return this.warm ? this.growTime : Trees.LONG_AGO;
  }

  private updateRadius(height: number): void {
    const { radiusGround, radiusPeak } = this.params;
    const { radiusFar, revealHeight, radiusStep } = TREES.streaming;
    const share = THREE.MathUtils.clamp(
      (height - revealHeight[0]) / (revealHeight[1] - revealHeight[0]),
      0,
      1,
    );
    const wanted = this.isShowingFar
      ? radiusFar
      : THREE.MathUtils.lerp(radiusGround, radiusPeak, share);
    if (Math.abs(wanted - this.radius) < radiusStep) return;

    const snapped = Math.round(wanted / radiusStep) * radiusStep;
    if (snapped === this.radius) return;
    this.radius = snapped;
    this.hasUpdated = false;
  }

  private stream(x: number, z: number): void {
    const moveX = x - this.lastX;
    const moveZ = z - this.lastZ;
    const { minMove } = TREES.streaming;
    if (this.hasUpdated && moveX * moveX + moveZ * moveZ < minMove * minMove) {
      return;
    }
    this.hasUpdated = true;
    this.lastX = x;
    this.lastZ = z;

    this.unloadFar(x, z);
    this.grid.forEachNear(x, z, this.radius, this.loadCluster);
  }

  private unloadFar(x: number, z: number): void {
    const { unloadMargin } = TREES.streaming;
    const unloadSq = this.radius * this.radius + unloadMargin * unloadMargin;
    const { positions, loaded } = this.clusters;
    let kept = 0;
    for (const cluster of this.loadedClusters) {
      const dx = (positions[cluster * 2] ?? 0) - x;
      const dz = (positions[cluster * 2 + 1] ?? 0) - z;
      if (dx * dx + dz * dz > unloadSq) {
        loaded[cluster] = 0;
        this.show(cluster, Trees.HIDDEN);
        this.colliders.remove(cluster);
        this.crowns.unload(cluster);
      } else {
        this.loadedClusters[kept++] = cluster;
      }
    }
    this.loadedClusters.length = kept;
  }

  private updateTargets(x: number, z: number): void {
    const { positions, target } = this.clusters;
    for (const cluster of this.loadedClusters) {
      const dx = (positions[cluster * 2] ?? 0) - x;
      const dz = (positions[cluster * 2 + 1] ?? 0) - z;
      const level = this.levelAt(dx * dx + dz * dz, target[cluster] ?? 0);
      target[cluster] = level;
      this.crowns.showLevel(cluster, level, this.warm);
    }
  }

  private levelAt(distanceSq: number, current: number): number {
    const { near, far } = this.params;
    const { hysteresis } = TREES.levels;
    const nearEdge = current >= 1 ? near - hysteresis : near + hysteresis;
    const farEdge = current >= 2 ? far - hysteresis : far + hysteresis;
    if (distanceSq >= farEdge * farEdge) return 2;
    if (distanceSq >= nearEdge * nearEdge) return 1;
    return 0;
  }

  private flushBatches(): void {
    for (const levels of this.batches) {
      for (const batch of levels) batch.flush();
    }
  }

  private cull(camera: THREE.Camera): void {
    const { positions, sphereY, sphereRadius, target, shown } = this.clusters;
    if (!this.params.cull) {
      for (const cluster of this.loadedClusters) {
        this.show(cluster, target[cluster] ?? 0);
      }
      return;
    }

    this.viewProjection
      .copy(camera.matrixWorld)
      .invert()
      .premultiply(camera.projectionMatrix);
    this.frustum.setFromProjectionMatrix(this.viewProjection);
    for (const cluster of this.loadedClusters) {
      const visible = shown[cluster] !== Trees.HIDDEN;
      this.sphere.center.set(
        positions[cluster * 2] ?? 0,
        sphereY[cluster] ?? 0,
        positions[cluster * 2 + 1] ?? 0,
      );
      this.sphere.radius =
        (sphereRadius[cluster] ?? 0) + (visible ? TREES.levels.cullMargin : 0);
      const inView = this.frustum.intersectsSphere(this.sphere);
      this.show(cluster, inView ? (target[cluster] ?? 0) : Trees.HIDDEN);
    }
  }

  private show(cluster: number, level: number): void {
    const { shown, fadeFrom, fadeEnd } = this.clusters;
    const from = shown[cluster] ?? Trees.HIDDEN;
    if (from === level) return;

    shown[cluster] = level;
    this.finishFade(cluster);
    const crossFade = from !== Trees.HIDDEN && level !== Trees.HIDDEN;
    const now = this.stampTime();
    this.clusters.forEachMember(cluster, (type, instance) => {
      const oldBatch = this.batches[type]?.[from];
      const newBatch = this.batches[type]?.[level];
      if (!crossFade) oldBatch?.unload(instance);
      if (newBatch) this.loadTree(newBatch, type, instance);
      if (!crossFade) return;
      newBatch?.setValue(instance, Trees.FADE_IN, now);
      oldBatch?.setValue(instance, Trees.FADE_OUT, now);
    });
    if (!crossFade) return;

    fadeFrom[cluster] = from;
    fadeEnd[cluster] = now + TREES.grow.fadeDrop;
    this.pendingFades.push(cluster);
  }

  private loadTree(batch: InstanceBatch, type: number, instance: number): void {
    batch.load(instance);
    batch.setValue(
      instance,
      Trees.SPAWN,
      this.spawnTimes[type]?.[instance] ?? Trees.LONG_AGO,
    );
    batch.setValue(instance, Trees.FADE_IN, Trees.LONG_AGO);
    batch.setValue(instance, Trees.FADE_OUT, Trees.LONG_AGO);
    const bends = this.bends[type];
    if (!bends) return;
    batch.setValue(instance, Trees.BEND_LEAN, bends.lean(instance));
    batch.setValue(instance, Trees.BEND_TOP, bends.top(instance));
    batch.setValue(instance, Trees.BEND_WAY, bends.way(instance));
  }

  private finishFade(cluster: number): void {
    const { shown, fadeFrom } = this.clusters;
    const from = fadeFrom[cluster] ?? Trees.HIDDEN;
    if (from === Trees.HIDDEN) return;

    fadeFrom[cluster] = Trees.HIDDEN;
    if (from === shown[cluster]) return;
    this.clusters.forEachMember(cluster, (type, instance) => {
      this.batches[type]?.[from]?.unload(instance);
    });
  }

  private resolveFades(): void {
    const { fadeFrom, fadeEnd } = this.clusters;
    let kept = 0;
    for (const cluster of this.pendingFades) {
      if (fadeFrom[cluster] === Trees.HIDDEN) continue;
      if (this.growTime >= (fadeEnd[cluster] ?? 0)) {
        this.finishFade(cluster);
      } else {
        this.pendingFades[kept++] = cluster;
      }
    }
    this.pendingFades.length = kept;
  }

  private static createModels(
    types: TreesSetup['types'],
    uniforms: TreeSharedUniforms,
    bends: readonly (TreeBends | null)[],
  ): TreeModel[][] {
    return types.map((type, typeIndex) =>
      type.levels.map(
        (level, index) =>
          new TreeModel(level, {
            uniforms,
            windStrengthMult: index === 0 ? type.windStrengthMult : null,
            bends: bends[typeIndex] ?? null,
          }),
      ),
    );
  }

  private static createSpawnTimes(placement: PlacementSet): Float32Array[] {
    return placement.types.map(
      (rows) => new Float32Array(rows.length / placement.fieldCount),
    );
  }

  private static createBatches(
    models: readonly (readonly TreeModel[])[],
    placement: PlacementSet,
  ): InstanceBatch[][] {
    return models.map((levels, type) => {
      const matrices = placementMatrices(
        placement.types[type] ?? new Float32Array(),
        placement.fieldCount,
        Trees.firstLevel(levels).halfHeight,
      );
      return levels.map((model) => {
        const batch = new InstanceBatch(
          model.geometry,
          model.materials,
          matrices,
          model.depthMaterial
            ? [...Trees.ATTRIBUTES, ...Trees.BEND_ATTRIBUTES]
            : Trees.ATTRIBUTES,
        );
        if (model.depthMaterial)
          batch.mesh.customDepthMaterial = model.depthMaterial;
        return batch;
      });
    });
  }

  private static firstLevel<T>(levels: readonly T[]): T {
    const first = levels[0];
    if (first === undefined) throw new Error('Tree type has no models');
    return first;
  }

  private static createUniforms(burn: BurnUniforms): TreeSharedUniforms {
    return {
      ...burn,
      uGrowTime: { value: 0 },
      uWindTime: { value: 0 },
      uWindStrength: { value: 0 },
      uWindDirection: { value: new THREE.Vector2(1, 0) },
      uSeasonBlend: { value: 0 },
    };
  }

  private static defaultParams(): TreesParams {
    const { streaming, levels } = TREES;
    return {
      radiusGround: streaming.radiusGround,
      radiusPeak: streaming.radiusPeak,
      near: levels.near,
      far: levels.far,
      cull: true,
    };
  }
}
