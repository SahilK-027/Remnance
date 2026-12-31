import RAPIER from '@dimforge/rapier3d-compat';
import type * as THREE from 'three';
import { MAZE } from '../../../../Config/maze';
import type { MazeLayout, MazePlan } from '../../../../Types/maze';
import type { ShrineTrialHost } from '../../../../Types/shrines';
import { PIER_HALF } from './mazePieces';
import { lampSpot, mazeSpot } from './planMaze';

export default class MazeColliders {
  private static readonly LOW = 1; // boxes below this never hold the camera back

  private readonly host: ShrineTrialHost;
  private readonly centre: THREE.Vector3;
  private readonly jambs: number[];
  private readonly walls: number[];
  private readonly gates: number[];

  public constructor(
    host: ShrineTrialHost,
    centre: THREE.Vector3,
    jambs: readonly THREE.Vector3[],
  ) {
    this.host = host;
    this.centre = centre;
    this.jambs = [];
    this.walls = [];
    this.gates = [];
    const half = MAZE.wallFoot / 2;
    for (const spot of jambs)
      this.addBox(this.jambs, spot, half, MAZE.wallHeight, half);
  }

  public stand({ segments, nodes }: MazePlan, { lamps }: MazeLayout): void {
    const { wallHeight, lamp } = MAZE;
    this.setWalls({ segments, nodes }, wallHeight, wallHeight);
    for (const spot of lamps.map(lampSpot))
      this.add(
        this.walls,
        RAPIER.ColliderDesc.cylinder(lamp.height / 2, lamp.radius),
        spot,
        lamp.height,
        false,
      );
  }

  public lieDown(plan: MazePlan): void {
    this.setWalls(plan, MAZE.tops.wall, MAZE.tops.pier);
  }

  public setGates(areShut: boolean): void {
    if (areShut === this.gates.length > 0) return;
    this.drop(this.gates);
    if (!areShut) return;
    const { cells, cell, gate, wallHeight } = MAZE;
    const wide = cell / 2;
    const thin = gate.thickness / 2;
    for (const [column, row] of [
      [cells / 2, 0],
      [cells / 2, cells],
      [0, cells / 2],
      [cells, cells / 2],
    ] as const) {
      const isAcross = row === 0 || row === cells;
      this.add(
        this.gates,
        RAPIER.ColliderDesc.cuboid(
          isAcross ? wide : thin,
          wallHeight / 2,
          isAcross ? thin : wide,
        ),
        mazeSpot(column, row),
        wallHeight,
        false,
      );
    }
  }

  public destroy(): void {
    for (const list of [this.jambs, this.walls, this.gates]) this.drop(list);
  }

  private setWalls(
    { segments, nodes }: MazePlan,
    wallTop: number,
    pierTop: number,
  ): void {
    this.drop(this.walls);
    const { cell, wallThickness, wallFoot } = MAZE;
    const long = (cell + wallThickness) / 2;
    const thin = wallFoot / 2;
    for (const { column, row, isEast } of segments)
      this.addBox(
        this.walls,
        mazeSpot(column, row),
        isEast ? thin : long,
        wallTop,
        isEast ? long : thin,
      );
    for (const { column, row, isPier } of nodes.values())
      if (isPier)
        this.addBox(
          this.walls,
          mazeSpot(column, row),
          PIER_HALF,
          pierTop,
          PIER_HALF,
        );
  }

  private addBox(
    list: number[],
    spot: THREE.Vector3,
    halfX: number,
    height: number,
    halfZ: number,
  ): void {
    this.add(
      list,
      RAPIER.ColliderDesc.cuboid(halfX, height / 2, halfZ),
      spot,
      height,
      height > MazeColliders.LOW,
    );
  }

  private add(
    list: number[],
    shape: RAPIER.ColliderDesc,
    spot: THREE.Vector3,
    height: number,
    isCameraBlocker: boolean,
  ): void {
    const { x, y, z } = spot
      .clone()
      .add(this.centre)
      .add(this.host.group.position);
    const handle = this.host.addCollider(
      shape.setTranslation(x, y + height / 2, z),
      isCameraBlocker,
    );
    if (handle >= 0) list.push(handle);
  }

  private drop(list: number[]): void {
    for (const handle of list) this.host.removeCollider(handle);
    list.length = 0;
  }
}
