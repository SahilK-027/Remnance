import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { PLAYER } from '../../../Config/player';
import { SHRINES } from '../../../Config/shrines';
import paintedGlow from '../../../Shaders/Patches/ShrineGlow/emissive.glsl';
import type { FlightObstacle } from '../../../Types/pets';
import type {
  ShrineSiteConfig,
  ShrinesEvents,
  ShrinesSetup,
} from '../../../Types/shrines';
import type { SpireNavGrid } from '../../../Types/spires';
import EventEmitter from '../../Core/EventEmitter';
import type Physics from '../../Core/Physics/Physics';
import { seededRandom } from '../../Utils/random';
import { extendShader } from '../../Utils/shaderPatch';
import { appendTrimesh } from '../../Utils/trimesh';
import type HeightField from '../Terrain/HeightField';
import ShrineBeacon from './ShrineBeacon';
import ShrineEmbers from './ShrineEmbers';

interface ShrineSite {
  readonly config: ShrineSiteConfig;
  readonly root: THREE.Object3D;
  readonly ring: THREE.Group;
  readonly embers: ShrineEmbers;
  glow: number;
}

interface Footprint {
  readonly samples: readonly (readonly [number, number])[];
}

interface Plane {
  readonly a: number;
  readonly b: number;
  readonly c: number;
}

export default class Shrines {
  private static readonly SEED = 9371;
  private static readonly PROBE = 3;
  private static readonly FOOTPRINT_LAYER = 0.12; // share of model height counted as its base
  private static readonly FOOTPRINT_SAMPLES = 72;
  private static readonly NAV_SECTORS = 24; // directions the reach of a shrine is measured in
  private static readonly NAV_HEIGHTS = [0.08, 2]; // over the ground, stone between these stands in an animal's way

  private readonly heightField: HeightField;
  private readonly physics: Physics;
  private readonly sites: ShrineSite[];
  private readonly beacon: ShrineBeacon;
  private readonly colliderHandles: number[];
  private body: RAPIER.RigidBody | null;
  private near: ShrineSite | null;
  private pulse: number;
  private elapsed: number;

  public readonly group: THREE.Group;
  public readonly buildings: THREE.Object3D[]; // the shrine models alone, without rings, embers and beacons
  public readonly events: EventEmitter<ShrinesEvents>;
  public readonly positions: Float32Array; // x, z per shrine, in region order
  public readonly obstacles: FlightObstacle[]; // the ground round each shrine animals keep out of

  public constructor(setup: ShrinesSetup) {
    this.heightField = setup.heightField;
    this.physics = setup.physics;
    this.events = new EventEmitter();
    this.group = new THREE.Group();
    this.buildings = [];
    this.group.name = 'Shrines';
    this.sites = [];
    this.colliderHandles = [];
    this.body = null;
    this.near = null;
    this.pulse = 0;
    this.elapsed = 0;
    this.positions = new Float32Array(SHRINES.sites.length * 2);
    this.obstacles = [];
    this.beacon = new ShrineBeacon();
    this.setBeacon();
    this.setSites(setup.models, setup.placement);
    this.setColliders();
  }

  public get count(): number {
    return this.sites.length;
  }

  public setFrontier(region: number | null): void {
    const site = region === null ? undefined : this.sites[region];
    this.beacon.setTarget(
      site ? site.ring.position : null,
      site?.config.color ?? 0xffffff,
    );
  }

  public tryEnter(): boolean {
    if (!this.near) return false;
    this.events.emit('enter', { region: this.sites.indexOf(this.near) });
    return true;
  }

  public siteName(region: number): string {
    return this.sites[region]?.config.name ?? '';
  }

  public navCells(grid: SpireNavGrid): Uint32Array {
    const cells: number[] = [];
    for (const { root } of this.sites) {
      const { x, z } = root.position;
      const reaches = this.reaches(root);
      const widest = Math.max(...reaches) + SHRINES.navMargin;
      const toCol = Math.min(grid.size - 1, grid.cellIndex(x + widest));
      const toRow = Math.min(grid.size - 1, grid.cellIndex(z + widest));
      for (
        let row = Math.max(0, grid.cellIndex(z - widest));
        row <= toRow;
        row++
      )
        for (
          let col = Math.max(0, grid.cellIndex(x - widest));
          col <= toCol;
          col++
        ) {
          const dx = grid.cellCentre(col) - x;
          const dz = grid.cellCentre(row) - z;
          const reach = reaches[Shrines.sector(dx, dz)] ?? widest;
          if (Math.hypot(dx, dz) <= reach + SHRINES.navMargin)
            cells.push(row * grid.size + col);
        }
    }
    return new Uint32Array(cells);
  }

  public update(
    focus: THREE.Vector3,
    camera: THREE.PerspectiveCamera,
    delta: number,
    hour: number,
  ): void {
    this.pulse += delta * SHRINES.pulseSpeed;
    this.elapsed += delta;
    const reach = SHRINES.activateRadius * SHRINES.activateRadius;
    let near: ShrineSite | null = null;
    for (const site of this.sites) {
      const dx = focus.x - site.ring.position.x;
      const dz = focus.z - site.ring.position.z;
      const isNear = dx * dx + dz * dz <= reach;
      if (isNear) near = site;
      site.glow +=
        ((isNear ? 1 : 0) - site.glow) * Math.min(1, delta * SHRINES.fadeSpeed);
      if (site.glow < SHRINES.hideGlow && !isNear) {
        site.ring.visible = false;
        continue;
      }
      site.ring.visible = true;
      site.ring.scale.setScalar(
        SHRINES.ringMinScale + (1 - SHRINES.ringMinScale) * site.glow,
      );
      site.embers.update(this.pulse, this.elapsed, site.glow);
    }
    if (near !== this.near) {
      this.near = near;
      this.events.emit('nearChanged', {
        region: near ? this.sites.indexOf(near) : null,
      });
    }
    this.beacon.update(focus, camera, delta, hour);
  }

  public resize(height: number, dpr: number): void {
    this.beacon.resize(height, dpr);
    for (const site of this.sites) site.embers.resize(height, dpr);
  }

  public destroy(): void {
    for (const handle of this.colliderHandles) {
      this.physics.cameraBlockers.delete(handle);
      this.physics.stepUps.delete(handle);
    }
    if (this.body) this.physics.world?.removeRigidBody(this.body);
    this.body = null;
    for (const site of this.sites) site.embers.destroy();
    this.beacon.destroy();
    this.group.removeFromParent();
    this.events.destroy();
  }

  private setBeacon(): void {
    this.group.add(this.beacon.group);
  }

  private setSites(models: readonly GLTF[], placement: Float32Array): void {
    const random = seededRandom(Shrines.SEED);
    SHRINES.sites.forEach((config, i) => {
      const model = models[i];
      const x = placement[i * 3];
      const z = placement[i * 3 + 2];
      if (!model || x === undefined || z === undefined) return;
      const root = model.scene;
      root.name = config.name;
      const yaw = Math.atan2(-x, -z);
      this.seat(root, config, x, z, yaw);
      Shrines.applyPaintedGlow(root);
      const ring = new THREE.Group();
      ring.name = `${config.name} base`;
      const ringX = x + Math.sin(yaw) * config.forwardOffset;
      const ringZ = z + Math.cos(yaw) * config.forwardOffset;
      ring.position.set(
        ringX,
        this.heightField.getHeight(ringX, ringZ) + SHRINES.lift,
        ringZ,
      );
      ring.visible = false;
      const embers = new ShrineEmbers(config.color, random);
      ring.add(embers.points);
      this.group.add(root, ring);
      this.buildings.push(root);
      this.positions.set([x, z], i * 2);
      this.obstacles.push({
        x,
        z,
        radius: SHRINES.keepOut,
        top: new THREE.Box3().setFromObject(root).max.y,
      });
      this.sites.push({ config, root, ring, embers, glow: 0 });
    });
  }

  private seat(
    root: THREE.Object3D,
    config: ShrineSiteConfig,
    x: number,
    z: number,
    yaw: number,
  ): void {
    const box = new THREE.Box3().setFromObject(root);
    const size = box.getSize(new THREE.Vector3());
    const scale = size.y > 0 ? SHRINES.targetHeight / size.y : 1;
    const footprint = Shrines.footprint(root);
    root.scale.setScalar(scale);

    const heights = this.heightField;
    const probe = Shrines.PROBE;
    const east = heights.getHeight(x + probe, z);
    const west = heights.getHeight(x - probe, z);
    const south = heights.getHeight(x, z + probe);
    const north = heights.getHeight(x, z - probe);
    const centre = heights.getHeight(x, z);
    const normal = new THREE.Vector3(
      -(east - west) / (2 * probe),
      1,
      -(south - north) / (2 * probe),
    ).normalize();
    let baseHeight = (centre * 2 + east + west + south + north) / 6;
    let isFitted = false;
    if (footprint) {
      const cos = Math.cos(yaw);
      const sin = Math.sin(yaw);
      const points = footprint.samples.map(([localX, localZ]) => {
        const dx = (localX * cos + localZ * sin) * scale;
        const dz = (-localX * sin + localZ * cos) * scale;
        return [dx, dz, heights.getHeight(x + dx, z + dz)];
      });
      const plane = Shrines.fitPlane(points);
      if (plane) {
        normal.set(-plane.b, 1, -plane.c).normalize();
        const residuals = points
          .map(
            ([dx = 0, dz = 0, h = 0]) =>
              h - (plane.a + plane.b * dx + plane.c * dz),
          )
          .sort((left, right) => left - right);
        baseHeight =
          plane.a +
          (residuals[Math.floor(residuals.length * SHRINES.seatPercentile)] ??
            0);
        isFitted = true;
      }
    }

    const up = new THREE.Vector3(0, 1, 0);
    const maxTilt = isFitted ? SHRINES.maxTilt : SHRINES.probeTilt;
    const tilt = up.angleTo(normal);
    const tiltRotation = new THREE.Quaternion().setFromUnitVectors(up, normal);
    if (tilt > maxTilt)
      tiltRotation.slerp(new THREE.Quaternion(), 1 - maxTilt / tilt);
    root.quaternion
      .copy(tiltRotation)
      .multiply(new THREE.Quaternion().setFromAxisAngle(up, yaw));
    const sink = isFitted
      ? Math.min(config.sinkDepth, SHRINES.fitSink)
      : config.sinkDepth;
    root.position.set(x, baseHeight - box.min.y * scale - sink, z);
  }

  private reaches(root: THREE.Object3D): number[] {
    const { x, z } = root.position;
    const [low = 0, high = 0] = Shrines.NAV_HEIGHTS;
    const count = Shrines.NAV_SECTORS;
    const farthest = new Array<number>(count).fill(0);
    const vertex = new THREE.Vector3();
    root.updateMatrixWorld(true);
    root.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      const position = (child.geometry as THREE.BufferGeometry).getAttribute(
        'position',
      );
      for (let i = 0; i < position.count; i++) {
        vertex.fromBufferAttribute(position, i).applyMatrix4(child.matrixWorld);
        const over = vertex.y - this.heightField.getHeight(vertex.x, vertex.z);
        if (over < low || over > high) continue;
        const dx = vertex.x - x;
        const dz = vertex.z - z;
        const sector = Shrines.sector(dx, dz);
        farthest[sector] = Math.max(farthest[sector] ?? 0, Math.hypot(dx, dz));
      }
    });
    return farthest.map((reach, i) =>
      Math.max(
        reach,
        farthest[(i + 1) % count] ?? 0,
        farthest[(i + count - 1) % count] ?? 0,
      ),
    );
  }

  private setColliders(): void {
    const world = this.physics.world;
    if (!world || this.sites.length === 0) return;
    this.group.updateMatrixWorld(true);
    this.body = world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
    for (const site of this.sites) {
      site.root.traverse((child) => {
        if (!(child instanceof THREE.Mesh) || !this.body) return;
        const vertices: number[] = [];
        const indices: number[] = [];
        appendTrimesh(
          child.geometry as THREE.BufferGeometry,
          child.matrixWorld,
          vertices,
          indices,
        );
        const description = RAPIER.ColliderDesc.trimesh(
          new Float32Array(vertices),
          new Uint32Array(indices),
        )
          .setFriction(1)
          .setRestitution(0);
        const collider = world.createCollider(description, this.body);
        this.colliderHandles.push(collider.handle);
        this.physics.cameraBlockers.add(collider.handle);
        this.physics.stepUps.set(collider.handle, PLAYER.stairs.height);
      });
    }
  }

  private static sector(dx: number, dz: number): number {
    const turn = Math.atan2(dx, dz) / (Math.PI * 2) + 1;
    return Math.floor((turn % 1) * Shrines.NAV_SECTORS);
  }

  private static footprint(root: THREE.Object3D): Footprint | null {
    root.updateMatrixWorld(true);
    const vertex = new THREE.Vector3();
    const points: number[] = [];
    let minY = Infinity;
    let maxY = -Infinity;
    root.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      const position = (child.geometry as THREE.BufferGeometry).getAttribute(
        'position',
      );
      for (let i = 0; i < position.count; i++) {
        vertex.fromBufferAttribute(position, i).applyMatrix4(child.matrixWorld);
        points.push(vertex.x, vertex.y, vertex.z);
        minY = Math.min(minY, vertex.y);
        maxY = Math.max(maxY, vertex.y);
      }
    });
    if (points.length === 0) return null;
    const cut = minY + (maxY - minY) * Shrines.FOOTPRINT_LAYER;
    const low: [number, number][] = [];
    for (let i = 0; i < points.length; i += 3) {
      const y = points[i + 1] ?? Infinity;
      if (y <= cut) low.push([points[i] ?? 0, points[i + 2] ?? 0]);
    }
    if (low.length === 0) return null;
    const stride = Math.max(
      1,
      Math.floor(low.length / Shrines.FOOTPRINT_SAMPLES),
    );
    const samples: [number, number][] = [];
    for (let i = 0; i < low.length; i += stride) {
      const point = low[i];
      if (point) samples.push(point);
    }
    return { samples };
  }

  private static fitPlane(
    points: readonly (readonly number[])[],
  ): Plane | null {
    let n = 0;
    let sumX = 0;
    let sumZ = 0;
    let sumH = 0;
    let sumXX = 0;
    let sumZZ = 0;
    let sumXZ = 0;
    let sumXH = 0;
    let sumZH = 0;
    for (const [x = 0, z = 0, h = 0] of points) {
      n++;
      sumX += x;
      sumZ += z;
      sumH += h;
      sumXX += x * x;
      sumZZ += z * z;
      sumXZ += x * z;
      sumXH += x * h;
      sumZH += z * h;
    }
    const determinant = (m: readonly number[]): number => {
      const [
        m0 = 0,
        m1 = 0,
        m2 = 0,
        m3 = 0,
        m4 = 0,
        m5 = 0,
        m6 = 0,
        m7 = 0,
        m8 = 0,
      ] = m;
      return (
        m0 * (m4 * m8 - m5 * m7) -
        m1 * (m3 * m8 - m5 * m6) +
        m2 * (m3 * m7 - m4 * m6)
      );
    };
    const whole = determinant([
      n,
      sumX,
      sumZ,
      sumX,
      sumXX,
      sumXZ,
      sumZ,
      sumXZ,
      sumZZ,
    ]);
    if (Math.abs(whole) < 1e-9) return null;
    return {
      a:
        determinant([
          sumH,
          sumX,
          sumZ,
          sumXH,
          sumXX,
          sumXZ,
          sumZH,
          sumXZ,
          sumZZ,
        ]) / whole,
      b:
        determinant([n, sumH, sumZ, sumX, sumXH, sumXZ, sumZ, sumZH, sumZZ]) /
        whole,
      c:
        determinant([n, sumX, sumH, sumX, sumXX, sumXH, sumZ, sumXZ, sumZH]) /
        whole,
    };
  }

  private static applyPaintedGlow(root: THREE.Object3D): void {
    root.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      child.castShadow = true;
      child.receiveShadow = true;
      const material = child.material as THREE.MeshStandardMaterial;
      if (!material.map) return;
      material.transparent = false;
      extendShader(material, 'shrineGlow', (shader) => {
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <emissivemap_fragment>',
          paintedGlow,
        );
      });
    });
  }
}
