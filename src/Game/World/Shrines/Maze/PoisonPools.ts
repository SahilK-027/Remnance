import * as THREE from 'three';
import { MAZE } from '../../../../Config/maze';
import type { MazeCell } from '../../../../Types/maze';
import type { ShrineTrialHost } from '../../../../Types/shrines';
import { mazeSpot, nearOf } from './planMaze';

export default class PoisonPools {
  private static readonly EDGE_ATTRIBUTE = 'poisonEdge'; // -1 to 1 across the pool plane, the poison shader breaks the puddle edge on it
  private static readonly GONE = 0.001;

  private readonly host: ShrineTrialHost;
  private readonly centre: THREE.Vector3;
  private readonly geometry: THREE.PlaneGeometry;
  private readonly mesh: THREE.InstancedMesh;
  private readonly matrix: THREE.Matrix4;
  private readonly hazards: THREE.Box3[];
  private spots: readonly THREE.Vector3[]; // from the maze centre

  public constructor(
    host: ShrineTrialHost,
    parent: THREE.Object3D,
    centre: THREE.Vector3,
  ) {
    const poison = host.shell('poison')?.material;
    if (!poison || Array.isArray(poison))
      throw new Error('The maze needs the hall poison surface');
    this.host = host;
    this.centre = centre;
    this.geometry = PoisonPools.createGeometry();
    this.mesh = new THREE.InstancedMesh(
      this.geometry,
      poison,
      MAZE.deadEndPools + 1,
    );
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    parent.add(this.mesh);
    this.matrix = new THREE.Matrix4();
    this.hazards = [];
    this.spots = [];
  }

  public place(cells: readonly MazeCell[]): void {
    this.spots = cells.map(({ column, row }) =>
      mazeSpot(column + 0.5, row + 0.5),
    );
    this.mesh.count = this.spots.length;
  }

  public spread(standing: (near: number) => number): void {
    const { x, y, z } = this.centre;
    for (const [index, spot] of this.spots.entries()) {
      const size = Math.max(
        PoisonPools.GONE,
        THREE.MathUtils.smoothstep(standing(nearOf(spot)), 0.1, 1),
      );
      this.matrix
        .makeScale(size, 1, size)
        .setPosition(x + spot.x, y + MAZE.pool.lift, z + spot.z);
      this.mesh.setMatrixAt(index, this.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  public setHarmful(isHarmful: boolean): void {
    for (const box of this.hazards) this.host.removeHazard(box);
    this.hazards.length = 0;
    if (!isHarmful) return;
    const { size, lift } = MAZE.pool;
    for (const spot of this.spots) {
      const middle = spot.clone().add(this.centre);
      middle.y += lift;
      const box = new THREE.Box3().setFromCenterAndSize(
        middle,
        new THREE.Vector3(size, 0, size),
      );
      this.hazards.push(box);
      this.host.addHazard(box);
    }
  }

  public destroy(): void {
    this.setHarmful(false);
    this.mesh.removeFromParent();
    this.mesh.dispose();
    this.geometry.dispose();
  }

  private static createGeometry(): THREE.PlaneGeometry {
    const { splat } = MAZE.pool;
    const geometry = new THREE.PlaneGeometry(splat, splat);
    const position = geometry.getAttribute('position');
    const edge = new Float32Array(position.count * 2);
    for (let i = 0; i < position.count; i++) {
      edge[i * 2] = (position.getX(i) / splat) * 2;
      edge[i * 2 + 1] = (position.getY(i) / splat) * 2;
    }
    geometry.setAttribute(
      PoisonPools.EDGE_ATTRIBUTE,
      new THREE.BufferAttribute(edge, 2),
    );
    return geometry.rotateX(-Math.PI / 2);
  }
}
