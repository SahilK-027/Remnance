import * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { PLACEMENT_FIELD } from '../../../Config/placement';
import type { TrunkHit } from '../../../Types/archery';
import type { PlacementSet } from '../../../Types/placement';
import type { TrunkRing } from '../../../Types/trees';
import Physics from '../../Core/Physics/Physics';
import { collectMeshes } from '../Placement/modelGeometry';
import type TreeBends from './TreeBends';
import type TreeClusters from './TreeClusters';
import type TreeModel from './TreeModel';
import type TreeSway from './TreeSway';

interface Trunk {
  readonly triangles: Float32Array; // xyz per corner, three corners per triangle, centred like the drawn model
  readonly radius: number; // at scale 1, widest horizontal reach
  readonly bottom: number; // at scale 1
  readonly top: number; // at scale 1
  readonly halfHeight: number; // at scale 1, of the drawn model
}

export default class TreeTrunks {
  private static readonly TRUNK_NAME = /^trunk/i;
  private static readonly SLACK = 0.001; // so rounding never skips a triangle the ray touches

  private readonly trunks: readonly (Trunk | null)[];
  private readonly placement: PlacementSet;
  private readonly clusters: TreeClusters;
  private readonly bends: readonly (TreeBends | null)[];
  private readonly sways: readonly TreeSway[];
  private readonly ray: THREE.Ray;
  private readonly corners: readonly [
    THREE.Vector3,
    THREE.Vector3,
    THREE.Vector3,
  ];
  private readonly rests: readonly [
    THREE.Vector3,
    THREE.Vector3,
    THREE.Vector3,
  ]; // the corners in still air, before any bend
  private readonly point: THREE.Vector3;
  private readonly edge: THREE.Vector3;
  private readonly origin: THREE.Vector3; // world segment start of the current raycast
  private readonly direction: THREE.Vector3;
  private readonly crossings: number[]; // x, z where the trunk crosses the height asked for
  private length: number; // of the current raycast
  private lowest: number; // heights the ray passes the tree at, from its foot at scale 1
  private highest: number;
  private result: TrunkHit | null; // written by visitTree during a raycast
  private isSwaying: boolean; // the cluster being tested is drawn swaying

  public constructor(
    sources: readonly GLTF[],
    models: readonly TreeModel[],
    placement: PlacementSet,
    clusters: TreeClusters,
    bends: readonly (TreeBends | null)[],
    sways: readonly TreeSway[],
  ) {
    this.trunks = sources.map((source, type) => {
      const model = models[type];
      return model ? TreeTrunks.createTrunk(source, model) : null;
    });
    this.placement = placement;
    this.clusters = clusters;
    this.bends = bends;
    this.sways = sways;
    this.ray = new THREE.Ray();
    this.corners = [
      new THREE.Vector3(),
      new THREE.Vector3(),
      new THREE.Vector3(),
    ];
    this.rests = [
      new THREE.Vector3(),
      new THREE.Vector3(),
      new THREE.Vector3(),
    ];
    this.point = new THREE.Vector3();
    this.edge = new THREE.Vector3();
    this.origin = new THREE.Vector3();
    this.direction = new THREE.Vector3();
    this.crossings = [];
    this.length = 0;
    this.lowest = -Infinity;
    this.highest = Infinity;
    this.result = null;
    this.isSwaying = false;
  }

  public static createHit(): TrunkHit {
    return {
      ...Physics.createRayHit(),
      type: -1,
      instance: -1,
      treeX: 0,
      treeZ: 0,
      rest: new THREE.Vector3(),
    };
  }

  public ringAt(type: number, height: number, scale: number): TrunkRing | null {
    const trunk = this.trunks[type];
    if (!trunk) return null;
    const { triangles } = trunk;
    const level = height / scale - trunk.halfHeight;
    this.crossings.length = 0;
    for (let i = 0; i < triangles.length; i += 9)
      for (let corner = 0; corner < 9; corner += 3) {
        const from = i + corner;
        const to = i + ((corner + 3) % 9);
        const fromY = (triangles[from + 1] ?? 0) - level;
        const toY = (triangles[to + 1] ?? 0) - level;
        if (fromY * toY >= 0) continue;
        const share = fromY / (fromY - toY);
        this.crossings.push(
          THREE.MathUtils.lerp(triangles[from] ?? 0, triangles[to] ?? 0, share),
          THREE.MathUtils.lerp(
            triangles[from + 2] ?? 0,
            triangles[to + 2] ?? 0,
            share,
          ),
        );
      }
    return this.fitRing(scale);
  }

  public raycast(
    origin: THREE.Vector3,
    direction: THREE.Vector3,
    length: number,
    result: TrunkHit,
  ): TrunkHit {
    result.hit = false;
    result.distance = length;
    result.colliderHandle = null;
    this.origin.copy(origin);
    this.direction.copy(direction);
    this.length = length;
    this.result = result;

    const { positions, sphereY, sphereRadius, loaded, shown } = this.clusters;
    for (let cluster = 0; cluster < loaded.length; cluster++) {
      if (!loaded[cluster]) continue;
      const centreX = positions[cluster * 2] ?? 0;
      const centreZ = positions[cluster * 2 + 1] ?? 0;
      const radius = sphereRadius[cluster] ?? 0;
      this.point.set(centreX, sphereY[cluster] ?? 0, centreZ);
      if (this.segmentDistanceSquared(this.point) > radius * radius) continue;
      this.isSwaying = (shown[cluster] ?? 0) <= 0;
      this.clusters.forEachMember(cluster, this.visitTree);
    }
    this.result = null;
    return result;
  }

  private fitRing(scale: number): TrunkRing | null {
    const { crossings } = this;
    const count = crossings.length / 2;
    if (count === 0) return null;
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (let i = 0; i < crossings.length; i += 2) {
      const x = crossings[i] ?? 0;
      const z = crossings[i + 1] ?? 0;
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minZ = Math.min(minZ, z);
      maxZ = Math.max(maxZ, z);
    }
    const x = (minX + maxX) / 2;
    const z = (minZ + maxZ) / 2;
    let sum = 0;
    for (let i = 0; i < crossings.length; i += 2)
      sum += Math.hypot((crossings[i] ?? 0) - x, (crossings[i + 1] ?? 0) - z);
    return { x: x * scale, z: z * scale, radius: (sum / count) * scale };
  }

  private segmentDistanceSquared(point: THREE.Vector3): number {
    const along = THREE.MathUtils.clamp(
      this.edge.copy(point).sub(this.origin).dot(this.direction),
      0,
      this.length,
    );
    return this.edge
      .copy(this.origin)
      .addScaledVector(this.direction, along)
      .distanceToSquared(point);
  }

  private readonly visitTree = (type: number, instance: number): void => {
    const trunk = this.trunks[type];
    const rows = this.placement.types[type];
    const result = this.result;
    if (!trunk || !rows || !result) return;

    const row = instance * this.placement.fieldCount;
    const scale = rows[row + PLACEMENT_FIELD.scale] ?? 1;
    const x = rows[row + PLACEMENT_FIELD.x] ?? 0;
    const z = rows[row + PLACEMENT_FIELD.z] ?? 0;
    const centreY =
      (rows[row + PLACEMENT_FIELD.groundY] ?? 0) + trunk.halfHeight * scale;
    const bends = this.bends[type];
    const bend = bends?.isBent(instance) ? bends : null;
    const sway = this.isSwaying ? this.sways[type] : undefined;
    const reach =
      (trunk.radius + (bend?.reach ?? 0) + (sway?.reach ?? 0)) * scale;
    const dx = this.origin.x - x;
    const dz = this.origin.z - z;
    const flat = Math.hypot(this.direction.x, this.direction.z);
    const along =
      flat > 1e-6
        ? THREE.MathUtils.clamp(
            -(dx * this.direction.x + dz * this.direction.z) / (flat * flat),
            0,
            this.length,
          )
        : 0;
    if (along * flat - reach > result.distance) return;
    const nearX = dx + this.direction.x * along;
    const nearZ = dz + this.direction.z * along;
    if (nearX * nearX + nearZ * nearZ > reach * reach) return;
    const lowY = Math.min(
      this.origin.y,
      this.origin.y + this.direction.y * this.length,
    );
    const highY = Math.max(
      this.origin.y,
      this.origin.y + this.direction.y * this.length,
    );
    if (
      highY < centreY + trunk.bottom * scale ||
      lowY > centreY + trunk.top * scale
    ) {
      return;
    }

    const yaw = rows[row + PLACEMENT_FIELD.yaw] ?? 0;
    const cos = Math.cos(yaw);
    const sin = Math.sin(yaw);
    const localX = dx / scale;
    const localY = (this.origin.y - centreY) / scale;
    const localZ = dz / scale;
    this.ray.origin.set(
      cos * localX - sin * localZ,
      localY,
      sin * localX + cos * localZ,
    );
    this.ray.direction.set(
      cos * this.direction.x - sin * this.direction.z,
      this.direction.y,
      sin * this.direction.x + cos * this.direction.z,
    );
    this.setHeights(
      localY + trunk.halfHeight,
      scale,
      along,
      Math.sqrt(reach * reach - nearX * nearX - nearZ * nearZ) / flat,
      bend ? Infinity : (sway?.reach ?? 0),
    );
    const isHit = this.hitTriangles(
      trunk,
      result.distance / scale,
      scale,
      cos,
      sin,
      result,
      (corner) => {
        sway?.sway(instance, corner);
        bend?.apply(instance, corner);
        corner.y -= trunk.halfHeight;
      },
    );
    if (!isHit) return;
    result.type = type;
    result.instance = instance;
    result.treeX = x;
    result.treeZ = z;
  };

  private setHeights(
    from: number,
    scale: number,
    along: number,
    halfChord: number,
    margin: number,
  ): void {
    const enter = Math.max(0, along - halfChord);
    const leave = Math.min(this.length, along + halfChord);
    const first = from + (this.direction.y * enter) / scale;
    const last = from + (this.direction.y * leave) / scale;
    this.lowest = Math.min(first, last) - margin - TreeTrunks.SLACK;
    this.highest = Math.max(first, last) + margin + TreeTrunks.SLACK;
  }

  private isPassed(triangles: Float32Array, i: number, foot: number): boolean {
    const a = (triangles[i + 1] ?? 0) + foot;
    const b = (triangles[i + 4] ?? 0) + foot;
    const c = (triangles[i + 7] ?? 0) + foot;
    return Math.max(a, b, c) < this.lowest || Math.min(a, b, c) > this.highest;
  }

  private hitTriangles(
    trunk: Trunk,
    maxLocal: number,
    scale: number,
    cos: number,
    sin: number,
    result: TrunkHit,
    place: (corner: THREE.Vector3) => void,
  ): boolean {
    const [a, b, c] = this.corners;
    const [restA, restB, restC] = this.rests;
    const { triangles } = trunk;
    let nearest = maxLocal;
    let found = false;
    for (let i = 0; i < triangles.length; i += 9) {
      if (this.isPassed(triangles, i, trunk.halfHeight)) continue;
      restA.fromArray(triangles, i).y += trunk.halfHeight;
      restB.fromArray(triangles, i + 3).y += trunk.halfHeight;
      restC.fromArray(triangles, i + 6).y += trunk.halfHeight;
      place(a.copy(restA));
      place(b.copy(restB));
      place(c.copy(restC));
      if (!this.ray.intersectTriangle(a, b, c, false, this.point)) continue;
      const distance = this.point.distanceTo(this.ray.origin);
      if (distance >= nearest) continue;
      nearest = distance;
      found = true;
      THREE.Triangle.getInterpolation(
        this.point,
        a,
        b,
        c,
        restA,
        restB,
        restC,
        result.rest,
      );
      this.edge.subVectors(c, a).cross(b.sub(a)).normalize();
    }
    if (!found) return false;

    if (this.edge.dot(this.ray.direction) > 0) this.edge.negate();
    const normalX = cos * this.edge.x + sin * this.edge.z;
    const normalZ = -sin * this.edge.x + cos * this.edge.z;
    result.hit = true;
    result.distance = nearest * scale;
    result.point
      .copy(this.origin)
      .addScaledVector(this.direction, result.distance);
    result.normal.set(normalX, this.edge.y, normalZ).normalize();
    return true;
  }

  private static createTrunk(source: GLTF, model: TreeModel): Trunk | null {
    const meshes = collectMeshes(source).filter((mesh) =>
      TreeTrunks.TRUNK_NAME.test(mesh.name),
    );
    if (meshes.length === 0) return null;

    const parts = meshes.map((mesh) => {
      const geometry = mesh.geometry.index
        ? mesh.geometry.toNonIndexed()
        : mesh.geometry.clone();
      geometry.applyMatrix4(mesh.matrixWorld);
      geometry.translate(model.shift.x, model.shift.y, model.shift.z);
      return geometry;
    });
    const total = parts.reduce(
      (sum, part) => sum + part.getAttribute('position').count * 3,
      0,
    );
    const triangles = new Float32Array(total);
    let offset = 0;
    let radius = 0;
    let bottom = Infinity;
    let top = -Infinity;
    for (const part of parts) {
      const position = part.getAttribute('position');
      for (let i = 0; i < position.count; i++) {
        const x = position.getX(i);
        const y = position.getY(i);
        const z = position.getZ(i);
        triangles[offset++] = x;
        triangles[offset++] = y;
        triangles[offset++] = z;
        radius = Math.max(radius, Math.hypot(x, z));
        bottom = Math.min(bottom, y);
        top = Math.max(top, y);
      }
      part.dispose();
    }
    return { triangles, radius, bottom, top, halfHeight: model.halfHeight };
  }
}
