import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { MAZE } from '../../../../Config/maze';
import type { MazeCell, MazeLamp, MazeLayout } from '../../../../Types/maze';
import type { ShrineTrialHost } from '../../../../Types/shrines';
import MazeLamps from './MazeLamps';

interface MazeCollider {
  readonly handle: number;
  readonly foot: THREE.Vector3; // world centre as built, before any sinking
}

interface MazeWallsSetup {
  readonly host: ShrineTrialHost;
  readonly centre: THREE.Vector3; // hall-local maze centre at floor level
  readonly pieces: GLTF; // maze_wall along +x, maze_node, maze_lamp and its maze_lamp_core, all on their origin
  readonly lightmap: THREE.Texture;
}

export default class MazeWalls {
  private static readonly WALL_NODE = 'maze_wall';
  private static readonly NODE_PIECE = 'maze_node';
  private static readonly LAMP_NODE = 'maze_lamp';
  private static readonly LAMP_CORE_NODE = 'maze_lamp_core';
  private static readonly ACROSS = new THREE.Quaternion().setFromAxisAngle(
    new THREE.Vector3(0, 1, 0),
    Math.PI / 2,
  ); // an east wall runs along the hall z axis
  private static readonly ALONG = new THREE.Quaternion();
  private static readonly SCALE = new THREE.Vector3(1, 1, 1);
  private static readonly EDGE_ATTRIBUTE = 'poisonEdge'; // -1 to 1 across the pool plane, the poison shader breaks the puddle edge on it

  private readonly host: ShrineTrialHost;
  private readonly centre: THREE.Vector3;
  private readonly origin: THREE.Vector3; // the hall's world position, colliders sit on the hall body in world space
  private readonly walls: THREE.InstancedMesh[];
  private readonly posts: THREE.InstancedMesh[]; // one per node block material, on every inner grid node a wall reaches and as both jambs of every gate
  private readonly lampStones: THREE.InstancedMesh[]; // one per lantern material
  private readonly lamps: MazeLamps;
  private readonly lampFeet: THREE.Matrix4[];
  private readonly pools: THREE.InstancedMesh;
  private readonly poolGeometry: THREE.PlaneGeometry;
  private readonly colliders: MazeCollider[];
  private readonly sinker: THREE.Group; // walls, node blocks and lanterns, slid into the floor once solved
  private readonly hazards: THREE.Box3[];
  private readonly matrix: THREE.Matrix4;
  private readonly position: THREE.Vector3;

  public constructor(setup: MazeWallsSetup) {
    const { host, centre, pieces, lightmap } = setup;
    const { cells } = MAZE;
    const edges = 2 * cells * (cells - 1);
    const nodes = (cells + 1) * (cells + 1);
    const poison = host.shell('poison')?.material;
    if (!poison || Array.isArray(poison))
      throw new Error('The maze needs the hall poison surface');
    this.host = host;
    this.centre = centre.clone();
    this.origin = host.group.position.clone();
    this.colliders = [];
    this.sinker = new THREE.Group();
    host.group.add(this.sinker);
    this.hazards = [];
    this.matrix = new THREE.Matrix4();
    this.position = new THREE.Vector3();
    this.walls = this.instance(pieces, MazeWalls.WALL_NODE, lightmap, edges);
    this.posts = this.instance(pieces, MazeWalls.NODE_PIECE, lightmap, nodes);
    this.lampStones = this.instance(
      pieces,
      MazeWalls.LAMP_NODE,
      lightmap,
      MAZE.lamps,
    );
    this.lamps = new MazeLamps(this.sinker, MazeWalls.lampCore(pieces));
    this.lampFeet = [];
    this.poolGeometry = MazeWalls.createPoolGeometry();
    this.pools = new THREE.InstancedMesh(
      this.poolGeometry,
      poison,
      MAZE.deadEndPools + 1,
    );
    this.pools.count = 0;
    host.group.add(this.pools);
  }

  public build(layout: MazeLayout): void {
    this.clear();
    const nodes = layout.cells + 1;
    const alongX = new Array<number>(nodes * nodes).fill(0);
    const alongZ = new Array<number>(nodes * nodes).fill(0);
    let wallCount = 0;
    for (let column = 0; column < layout.cells; column++) {
      for (let row = 0; row < layout.cells; row++) {
        const index = column * layout.cells + row;
        if (column < layout.cells - 1 && layout.east[index]) {
          this.addWall(wallCount++, column + 1, row + 0.5, true);
          MazeWalls.count(alongZ, this.node(column + 1, row));
          MazeWalls.count(alongZ, this.node(column + 1, row + 1));
        }
        if (row < layout.cells - 1 && layout.north[index]) {
          this.addWall(wallCount++, column + 0.5, row + 1, false);
          MazeWalls.count(alongX, this.node(column, row + 1));
          MazeWalls.count(alongX, this.node(column + 1, row + 1));
        }
      }
    }
    let postCount = 0;
    for (let node = 0; node < nodes * nodes; node++) {
      const column = Math.floor(node / nodes);
      const row = node % nodes;
      const onBoundary =
        column === 0 || row === 0 || column === nodes - 1 || row === nodes - 1;
      const isJamb = onBoundary && MazeWalls.isGateJamb(column, row);
      const x = alongX[node] ?? 0;
      const z = alongZ[node] ?? 0;
      if (onBoundary ? !isJamb : x + z === 0) continue;
      const position = this.local(column, row);
      this.matrix.compose(position, MazeWalls.ALONG, MazeWalls.SCALE);
      if (isJamb) {
        const half = MAZE.wallFoot / 2;
        this.addBox(position, half, MAZE.wallHeight, half);
      }
      for (const mesh of this.posts) mesh.setMatrixAt(postCount, this.matrix);
      postCount++;
    }
    for (const [index, cell] of layout.pools.entries())
      this.addPool(index, cell);
    this.lampFeet.length = 0;
    for (const lamp of layout.lamps) this.addLamp(lamp);
    for (const [index, foot] of this.lampFeet.entries())
      for (const mesh of this.lampStones) mesh.setMatrixAt(index, foot);
    this.commit(this.lampStones, this.lampFeet.length);
    this.lamps.setFeet(this.lampFeet);
    this.commit(this.walls, wallCount);
    this.commit(this.posts, postCount);
    this.commit([this.pools], layout.pools.length);
  }

  public setSunk(depth: number): void {
    this.sinker.position.y = -depth;
    for (const { handle, foot } of this.colliders)
      this.host.moveCollider(handle, foot.x, foot.y - depth, foot.z);
  }

  public dropColliders(): void {
    for (const { handle } of this.colliders) this.host.removeCollider(handle);
    this.colliders.length = 0;
  }

  public update(delta: number): void {
    this.lamps.update(delta);
  }

  public destroy(): void {
    this.clear();
    this.lamps.destroy();
    this.sinker.removeFromParent();
    for (const mesh of [
      ...this.walls,
      ...this.posts,
      ...this.lampStones,
      this.pools,
    ]) {
      mesh.removeFromParent();
      mesh.dispose();
    }
    this.poolGeometry.dispose();
  }

  private static count(list: number[], index: number): void {
    list[index] = (list[index] ?? 0) + 1;
  }

  private static isGateJamb(column: number, row: number): boolean {
    const middle = Math.floor(MAZE.cells / 2);
    return [column, row].some(
      (along) => along === middle || along === middle + 1,
    );
  }

  private static lampCore(pieces: GLTF): THREE.BufferGeometry {
    const node = pieces.scene.getObjectByName(MazeWalls.LAMP_CORE_NODE);
    const meshes: THREE.Mesh[] = [];
    node?.traverse((child) => {
      if (child instanceof THREE.Mesh) meshes.push(child as THREE.Mesh);
    });
    const core = meshes[0];
    if (!core)
      throw new Error(
        `The maze pieces need a "${MazeWalls.LAMP_CORE_NODE}" mesh`,
      );
    return core.geometry;
  }

  private static createPoolGeometry(): THREE.PlaneGeometry {
    const { splat } = MAZE.pool;
    const geometry = new THREE.PlaneGeometry(splat, splat);
    const position = geometry.getAttribute('position');
    const edge = new Float32Array(position.count * 2);
    for (let i = 0; i < position.count; i++) {
      edge[i * 2] = (position.getX(i) / splat) * 2;
      edge[i * 2 + 1] = (position.getY(i) / splat) * 2;
    }
    geometry.setAttribute(
      MazeWalls.EDGE_ATTRIBUTE,
      new THREE.BufferAttribute(edge, 2),
    );
    return geometry.rotateX(-Math.PI / 2);
  }

  private instance(
    pieces: GLTF,
    name: string,
    lightmap: THREE.Texture,
    count: number,
  ): THREE.InstancedMesh[] {
    const node = pieces.scene.getObjectByName(name);
    if (!node) throw new Error(`The maze pieces need a "${name}" node`);
    const meshes: THREE.InstancedMesh[] = [];
    node.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      const source = child as THREE.Mesh;
      const material = this.host.bakedMaterial(
        source,
        lightmap,
        MAZE.lightmapScale,
      );
      const mesh = new THREE.InstancedMesh(source.geometry, material, count);
      mesh.count = 0;
      mesh.receiveShadow = true;
      mesh.castShadow = false;
      this.sinker.add(mesh);
      meshes.push(mesh);
    });
    return meshes;
  }

  private addWall(
    index: number,
    column: number,
    row: number,
    isEast: boolean,
  ): void {
    const { cell, wallThickness, wallHeight } = MAZE;
    const position = this.local(column, row);
    this.matrix.compose(
      position,
      isEast ? MazeWalls.ACROSS : MazeWalls.ALONG,
      MazeWalls.SCALE,
    );
    for (const mesh of this.walls) mesh.setMatrixAt(index, this.matrix);
    const length = (cell + wallThickness) / 2;
    const thickness = MAZE.wallFoot / 2;
    this.addBox(
      position,
      isEast ? thickness : length,
      wallHeight,
      isEast ? length : thickness,
    );
  }

  private addBox(
    foot: THREE.Vector3,
    halfX: number,
    height: number,
    halfZ: number,
  ): void {
    this.addFixed(
      RAPIER.ColliderDesc.cuboid(halfX, height / 2, halfZ),
      foot,
      height,
      true,
    );
  }

  private addFixed(
    collider: RAPIER.ColliderDesc,
    foot: THREE.Vector3,
    height: number,
    isCameraBlocker: boolean,
  ): void {
    const centre = new THREE.Vector3(
      foot.x + this.origin.x,
      foot.y + this.origin.y + height / 2,
      foot.z + this.origin.z,
    );
    const handle = this.host.addCollider(
      collider.setTranslation(centre.x, centre.y, centre.z),
      isCameraBlocker,
    );
    if (handle >= 0) this.colliders.push({ handle, foot: centre });
  }

  private addLamp({ cell, column, row }: MazeLamp): void {
    const { lamp, cell: size, wallFoot } = MAZE;
    const reach = size / 2 - wallFoot / 2 - lamp.clear;
    const foot = this.local(
      cell.column + 0.5 + (column * reach) / size,
      cell.row + 0.5 + (row * reach) / size,
    );
    this.lampFeet.push(new THREE.Matrix4().makeTranslation(foot));
    this.addFixed(
      RAPIER.ColliderDesc.cylinder(lamp.height / 2, lamp.radius),
      foot,
      lamp.height,
      false,
    );
  }

  private addPool(index: number, { column, row }: MazeCell): void {
    const { size, lift } = MAZE.pool;
    const position = this.local(column + 0.5, row + 0.5);
    position.y += lift;
    this.matrix.makeTranslation(position);
    this.pools.setMatrixAt(index, this.matrix);
    const half = size / 2;
    const box = new THREE.Box3(
      new THREE.Vector3(position.x - half, position.y, position.z - half),
      new THREE.Vector3(position.x + half, position.y, position.z + half),
    );
    this.hazards.push(box);
    this.host.addHazard(box);
  }

  private commit(meshes: readonly THREE.InstancedMesh[], count: number): void {
    for (const mesh of meshes) {
      mesh.count = count;
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
    }
  }

  private clear(): void {
    this.dropColliders();
    this.sinker.position.y = 0;
    for (const box of this.hazards) this.host.removeHazard(box);
    this.hazards.length = 0;
  }

  private node(column: number, row: number): number {
    return column * (MAZE.cells + 1) + row;
  }

  private local(column: number, row: number): THREE.Vector3 {
    const { cell, cells } = MAZE;
    return this.position.set(
      this.centre.x + (column - cells / 2) * cell,
      this.centre.y,
      this.centre.z - (row - cells / 2) * cell,
    );
  }
}
