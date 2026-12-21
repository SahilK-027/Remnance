import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import { SPIRES } from '../../../Config/spires';
import { WATER } from '../../../Config/water';
import type { FlightObstacle } from '../../../Types/pets';
import type {
  SpireLedges,
  SpireNavGrid,
  SpirePlantSpot,
  SpirePlants,
  SpireScatter,
  SpireShell,
  SpireSite,
  SpiresEvents,
  SpiresSetup,
} from '../../../Types/spires';
import EventEmitter from '../../Core/EventEmitter';
import type Physics from '../../Core/Physics/Physics';
import { firstGeometry } from '../../Utils/gltf';
import { seededRandom } from '../../Utils/random';
import type HeightField from '../Terrain/HeightField';
import SpireRockMaterial from './SpireRockMaterial';

export default class Spires {
  private static readonly UP = new THREE.Vector3(0, 1, 0);
  private static readonly FOOT_SAMPLES = 12;

  private readonly physics: Physics;
  private readonly heightField: HeightField;
  private readonly bodies: RAPIER.RigidBody[];
  private readonly rock: SpireRockMaterial;
  private readonly shells: SpireShell[]; // world-space triangles of each spire's own mesh, built into colliders once physics is up
  private readonly meshes: THREE.Mesh[];
  private readonly feet: { x: number; z: number; radius: number }[]; // low footprint per site, m

  public readonly events: EventEmitter<SpiresEvents>;
  public readonly group: THREE.Group;
  public readonly tops: THREE.Vector3[]; // highest point per site
  public readonly obstacles: FlightObstacle[]; // one round each spire for birds to fly about

  public constructor(setup: SpiresSetup) {
    this.physics = setup.physics;
    this.heightField = setup.heightField;
    this.bodies = [];
    this.shells = [];
    this.rock = new SpireRockMaterial(setup.look);
    this.meshes = [];
    this.feet = [];
    this.events = new EventEmitter();
    this.group = new THREE.Group();
    this.group.name = 'spires';
    this.tops = [];
    this.obstacles = [];

    this.setSites(setup);
  }

  public visitFoot(index: number): void {
    const site = SPIRES.sites[index];
    if (!site) return;
    const gap = site.height * SPIRES.footShare * site.girth + SPIRES.visitGap;
    const x = site.x;
    const z = site.z + gap;
    this.events.emit(
      'visit',
      new THREE.Vector3(x, this.heightField.getHeight(x, z), z),
    );
  }

  public visitTop(index: number): void {
    const top = this.tops[index];
    if (top) this.events.emit('visit', top.clone());
  }

  public navCells(grid: SpireNavGrid): Uint32Array {
    const cells: number[] = [];
    for (const foot of this.feet) {
      const reach = foot.radius + SPIRES.navReach;
      const fromCol = grid.cellIndex(foot.x - reach);
      const toCol = grid.cellIndex(foot.x + reach);
      const fromRow = grid.cellIndex(foot.z - reach);
      const toRow = grid.cellIndex(foot.z + reach);
      for (let row = fromRow; row <= toRow; row++) {
        for (let col = fromCol; col <= toCol; col++) {
          if (row < 0 || col < 0 || row >= grid.size || col >= grid.size) {
            continue;
          }
          const dx = grid.cellCentre(col) - foot.x;
          const dz = grid.cellCentre(row) - foot.z;
          if (Math.hypot(dx, dz) <= reach) cells.push(row * grid.size + col);
        }
      }
    }
    return new Uint32Array(cells);
  }

  public plantSpots(clear: readonly { x: number; z: number }[]): SpirePlants[] {
    const { flowers, bushes, flowerSpacing, bushSpacing, seed } = SPIRES.plants;
    const random = seededRandom(seed);
    return SPIRES.sites.map((site, index) => {
      const mesh = this.meshes[index];
      const top = this.tops[index]?.y ?? 0;
      if (!mesh) return { x: site.x, z: site.z, flowers: [], bushes: [] };
      const ledges = this.ledgesOf(mesh.geometry);
      const taken: SpirePlantSpot[] = [];
      const pick = (count: number, spacing: number, ceiling: number) =>
        this.scatter(ledges, random, { count, spacing, ceiling, clear, taken });
      return {
        x: site.x,
        z: site.z,
        bushes: pick(bushes, bushSpacing, top - SPIRES.plants.bushBelowTop),
        flowers: pick(flowers, flowerSpacing, Infinity),
      };
    });
  }

  public update(): void {
    if (this.bodies.length < this.shells.length) this.addBodies();
  }

  public destroy(): void {
    for (const body of this.bodies) {
      for (let i = 0; i < body.numColliders(); i++) {
        const { handle } = body.collider(i);
        this.physics.cameraBlockers.delete(handle);
        this.physics.untagCollider('spires', handle);
      }
      this.physics.world?.removeRigidBody(body);
    }
    this.bodies.length = 0;
    for (const mesh of this.meshes) mesh.geometry.dispose();
    this.meshes.length = 0;
    this.rock.destroy();
    this.group.removeFromParent();
    this.events.destroy();
  }

  private setSites({ model }: SpiresSetup): void {
    const shape = firstGeometry(model);
    for (const site of SPIRES.sites) {
      const matrix = this.siteMatrix(site);
      const mesh = Spires.createMesh(shape, matrix, this.rock.material);
      mesh.name = site.id;
      this.group.add(mesh);
      this.meshes.push(mesh);
      this.tops.push(Spires.highest(mesh.geometry));
      const foot = Spires.foot(mesh.geometry, site);
      this.feet.push(foot);
      this.obstacles.push({
        x: foot.x,
        z: foot.z,
        radius: foot.radius + SPIRES.flightReach,
        top: (this.tops[this.tops.length - 1]?.y ?? 0) + SPIRES.flightReach,
      });
      this.shells.push(Spires.shellOf(shape, matrix));
    }
  }

  private siteMatrix(site: SpireSite): THREE.Matrix4 {
    const reach = site.height * SPIRES.footShare * site.girth;
    let ground = this.heightField.getHeight(site.x, site.z);
    for (let i = 0; i < Spires.FOOT_SAMPLES; i++) {
      const angle = (i / Spires.FOOT_SAMPLES) * Math.PI * 2;
      ground = Math.min(
        ground,
        this.heightField.getHeight(
          site.x + Math.cos(angle) * reach,
          site.z + Math.sin(angle) * reach,
        ),
      );
    }
    const base = ground - SPIRES.sink;
    const size =
      this.heightField.getHeight(site.x, site.z) + site.height - base;
    return new THREE.Matrix4().compose(
      new THREE.Vector3(site.x, base, site.z),
      new THREE.Quaternion().setFromAxisAngle(Spires.UP, site.yaw),
      new THREE.Vector3(size * site.girth, size, size * site.girth),
    );
  }

  private addBodies(): void {
    const world = this.physics.world;
    if (!world) return;
    for (const { vertices, indices } of this.shells) {
      const body = world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
      const collider = world.createCollider(
        RAPIER.ColliderDesc.trimesh(
          vertices,
          indices,
          RAPIER.TriMeshFlags.FIX_INTERNAL_EDGES,
        )
          .setFriction(SPIRES.friction)
          .setRestitution(0),
        body,
      );
      this.physics.cameraBlockers.add(collider.handle);
      this.physics.tagCollider('spires', collider.handle);
      this.bodies.push(body);
    }
  }

  private static shellOf(
    shape: THREE.BufferGeometry,
    matrix: THREE.Matrix4,
  ): SpireShell {
    const geometry = shape.clone().applyMatrix4(matrix);
    const position = geometry.getAttribute('position');
    const vertices = new Float32Array(position.count * 3);
    for (let i = 0; i < position.count; i++) {
      vertices[i * 3] = position.getX(i);
      vertices[i * 3 + 1] = position.getY(i);
      vertices[i * 3 + 2] = position.getZ(i);
    }
    const index = geometry.getIndex();
    const count = index ? index.count : position.count;
    const indices = new Uint32Array(count);
    for (let i = 0; i < count; i++) indices[i] = index ? index.getX(i) : i;
    geometry.dispose();
    return { vertices, indices };
  }

  private static createMesh(
    shape: THREE.BufferGeometry,
    matrix: THREE.Matrix4,
    material: THREE.Material,
  ): THREE.Mesh {
    const geometry = shape.toNonIndexed().applyMatrix4(matrix);
    geometry.deleteAttribute('normal');
    geometry.computeVertexNormals();
    geometry.computeBoundingSphere();
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }

  private static foot(
    geometry: THREE.BufferGeometry,
    site: SpireSite,
  ): { x: number; z: number; radius: number } {
    const position = geometry.getAttribute('position');
    let low = Infinity;
    for (let i = 0; i < position.count; i++) {
      low = Math.min(low, position.getY(i));
    }
    const band = low + SPIRES.sink + site.height * SPIRES.footBand;
    let radius = 0;
    for (let i = 0; i < position.count; i++) {
      if (position.getY(i) > band) continue;
      radius = Math.max(
        radius,
        Math.hypot(position.getX(i) - site.x, position.getZ(i) - site.z),
      );
    }
    return { x: site.x, z: site.z, radius: radius * SPIRES.footCore };
  }

  private static highest(geometry: THREE.BufferGeometry): THREE.Vector3 {
    const position = geometry.getAttribute('position');
    const top = new THREE.Vector3(0, -Infinity, 0);
    for (let i = 0; i < position.count; i++) {
      if (position.getY(i) > top.y) top.fromBufferAttribute(position, i);
    }
    return top;
  }

  private ledgesOf(geometry: THREE.BufferGeometry): SpireLedges {
    const position = geometry.getAttribute('position');
    const a = new THREE.Vector3();
    const b = new THREE.Vector3();
    const c = new THREE.Vector3();
    const normal = new THREE.Vector3();
    const side = new THREE.Vector3();
    const corners: number[] = [];
    const areas: number[] = [];
    let total = 0;
    for (let i = 0; i + 2 < position.count; i += 3) {
      a.fromBufferAttribute(position, i);
      b.fromBufferAttribute(position, i + 1);
      c.fromBufferAttribute(position, i + 2);
      normal.subVectors(c, b).cross(side.subVectors(a, b));
      const area = normal.length() / 2;
      if (area <= 0 || normal.normalize().y < SPIRES.plants.upward) continue;
      corners.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
      total += area;
      areas.push(total);
    }
    return { corners, areas, total };
  }

  private scatter(
    ledges: SpireLedges,
    random: () => number,
    pick: SpireScatter,
  ): SpirePlantSpot[] {
    const spots: SpirePlantSpot[] = [];
    if (ledges.total <= 0) return spots;
    for (let plant = 0; plant < pick.count; plant++) {
      for (let attempt = 0; attempt < SPIRES.plants.tries; attempt++) {
        const spot = Spires.pointOn(ledges, random);
        if (!this.isOpen(spot, pick)) continue;
        spots.push(spot);
        pick.taken.push(spot);
        break;
      }
    }
    return spots;
  }

  private isOpen(spot: SpirePlantSpot, pick: SpireScatter): boolean {
    const { chestClear, waterClear, groundClear } = SPIRES.plants;
    if (spot.y > pick.ceiling) return false;
    if (spot.y < WATER.level + waterClear) return false;
    if (spot.y < this.heightField.getHeight(spot.x, spot.z) + groundClear)
      return false;
    const near = (other: { x: number; z: number }, gap: number): boolean =>
      Math.hypot(other.x - spot.x, other.z - spot.z) < gap;
    return (
      !pick.clear.some((chest) => near(chest, chestClear)) &&
      !pick.taken.some((plant) => near(plant, pick.spacing))
    );
  }

  private static pointOn(
    ledges: SpireLedges,
    random: () => number,
  ): SpirePlantSpot {
    const target = random() * ledges.total;
    let low = 0;
    let high = ledges.areas.length - 1;
    while (low < high) {
      const middle = (low + high) >> 1;
      if ((ledges.areas[middle] ?? 0) < target) low = middle + 1;
      else high = middle;
    }
    let u = random();
    let v = random();
    if (u + v > 1) {
      u = 1 - u;
      v = 1 - v;
    }
    const at = (corner: number, axis: number): number =>
      ledges.corners[low * 9 + corner * 3 + axis] ?? 0;
    const blend = (axis: number): number =>
      at(0, axis) +
      (at(1, axis) - at(0, axis)) * u +
      (at(2, axis) - at(0, axis)) * v;
    return { x: blend(0), y: blend(1), z: blend(2) };
  }
}
