import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import { SPIRES } from '../../../Config/spires';
import type { FlightObstacle } from '../../../Types/pets';
import type {
  SpireNavGrid,
  SpireSite,
  SpiresEvents,
  SpiresSetup,
} from '../../../Types/spires';
import EventEmitter from '../../Core/EventEmitter';
import type Physics from '../../Core/Physics/Physics';
import { firstGeometry } from '../../Utils/gltf';
import type HeightField from '../Terrain/HeightField';
import SpireFoliageMaterial from './SpireFoliageMaterial';

export default class Spires {
  private static readonly UP = new THREE.Vector3(0, 1, 0);
  private static readonly FOOT_SAMPLES = 12;

  private readonly physics: Physics;
  private readonly heightField: HeightField;
  private readonly bodies: RAPIER.RigidBody[];
  private readonly hulls: Float32Array[][]; // world-space convex point sets per site, built once physics is up
  private readonly meshes: THREE.Mesh[];
  private readonly foliage: SpireFoliageMaterial;
  private readonly feet: { x: number; z: number; radius: number }[]; // low footprint per site, m

  public readonly events: EventEmitter<SpiresEvents>;
  public readonly group: THREE.Group;
  public readonly tops: THREE.Vector3[]; // highest point per site
  public readonly obstacles: FlightObstacle[]; // one round each spire for birds to fly about

  public constructor(setup: SpiresSetup) {
    this.physics = setup.physics;
    this.heightField = setup.heightField;
    this.bodies = [];
    this.hulls = [];
    this.meshes = [];
    this.foliage = new SpireFoliageMaterial(setup.paintDark, setup.paintLight);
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
    const gap = site.height * SPIRES.footShare + SPIRES.visitGap;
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

  public update(): void {
    if (this.bodies.length < this.hulls.length) this.addBodies();
  }

  public destroy(): void {
    for (const body of this.bodies) {
      for (let i = 0; i < body.numColliders(); i++) {
        this.physics.cameraBlockers.delete(body.collider(i).handle);
      }
      this.physics.world?.removeRigidBody(body);
    }
    this.bodies.length = 0;
    for (const mesh of this.meshes) mesh.geometry.dispose();
    this.meshes.length = 0;
    this.foliage.destroy();
    this.group.removeFromParent();
  }

  private setSites({ model, collider, foliage, material }: SpiresSetup): void {
    const shape = firstGeometry(model);
    const hull = firstGeometry(collider);
    const tufts = firstGeometry(foliage);
    for (const site of SPIRES.sites) {
      const matrix = this.siteMatrix(site);
      const mesh = Spires.createMesh(shape, matrix, material);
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
      const leaves = Spires.createMesh(tufts, matrix, this.foliage.material);
      leaves.name = `${site.id}Foliage`;
      this.group.add(leaves);
      this.meshes.push(leaves);
      this.hulls.push(Spires.hullOf(hull, matrix));
    }
  }

  private siteMatrix(site: SpireSite): THREE.Matrix4 {
    const reach = site.height * SPIRES.footShare;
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
      new THREE.Vector3(size, size, size),
    );
  }

  private addBodies(): void {
    const world = this.physics.world;
    if (!world) return;
    for (const bands of this.hulls) {
      const body = world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
      for (const points of bands) {
        const description = RAPIER.ColliderDesc.convexHull(points);
        if (!description) continue;
        const collider = world.createCollider(
          description.setFriction(SPIRES.friction).setRestitution(0),
          body,
        );
        this.physics.cameraBlockers.add(collider.handle);
      }
      this.bodies.push(body);
    }
  }

  private static hullOf(
    hull: THREE.BufferGeometry,
    matrix: THREE.Matrix4,
  ): Float32Array[] {
    const geometry = hull.clone().applyMatrix4(matrix);
    const position = geometry.getAttribute('position');
    let low = Infinity;
    let high = -Infinity;
    for (let i = 0; i < position.count; i++) {
      low = Math.min(low, position.getY(i));
      high = Math.max(high, position.getY(i));
    }
    const { bands, bandOverlap } = SPIRES;
    const step = (high - low) / bands;
    const sets: Float32Array[] = [];
    for (let band = 0; band < bands; band++) {
      const from = low + band * step - step * bandOverlap;
      const to = low + (band + 1) * step + step * bandOverlap;
      const points: number[] = [];
      for (let i = 0; i < position.count; i++) {
        const y = position.getY(i);
        if (y < from || y > to) continue;
        points.push(position.getX(i), y, position.getZ(i));
      }
      if (points.length >= 12) sets.push(new Float32Array(points));
    }
    geometry.dispose();
    return sets;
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
}
