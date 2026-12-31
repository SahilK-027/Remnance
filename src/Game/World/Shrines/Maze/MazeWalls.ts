import * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { MAZE } from '../../../../Config/maze';
import type {
  MazeLayout,
  MazePlan,
  MazeUniforms,
} from '../../../../Types/maze';
import type { ShrineTrialHost } from '../../../../Types/shrines';
import MazeColliders from './MazeColliders';
import MazeLamps from './MazeLamps';
import { risenBy, sunkBy } from './mazeMotion';
import {
  PIER_QUARTERS,
  type PierQuarter,
  pierHead,
  pierHeight,
  pierQuarter,
  runPiece,
  type WallSide,
  wallPiece,
} from './mazePieces';
import PoisonPools from './PoisonPools';
import { lampSpot, mazeSpot, nearOf, nodeKey } from './planMaze';
import StonePieces from './StonePieces';

interface MazeWallsSetup {
  readonly host: ShrineTrialHost;
  readonly parent: THREE.Object3D;
  readonly centre: THREE.Vector3; // hall-local maze centre at floor level
  readonly pieces: GLTF; // maze_wall along +x, maze_node, maze_lamp and its maze_lamp_core, all on their origin
  readonly lightmap: THREE.Texture;
  readonly uniforms: MazeUniforms;
}

interface WallBay {
  readonly wall: StonePieces;
  readonly runs: ReadonlyMap<WallSide, StonePieces>; // from the wall's end to the next bay, where no pier stands
}

interface PierCorner {
  readonly way: PierQuarter;
  readonly stones: StonePieces;
}

export default class MazeWalls {
  private static readonly WALL_NODE = 'maze_wall';
  private static readonly PIER_NODE = 'maze_node';
  private static readonly LAMP_NODE = 'maze_lamp';
  private static readonly LAMP_CORE_NODE = 'maze_lamp_core';
  private static readonly SIDES: readonly WallSide[] = [1, -1];
  private static readonly FIXED = -1; // place in the wave of a stone that never moves
  private static readonly ACROSS = new THREE.Quaternion().setFromAxisAngle(
    new THREE.Vector3(0, 1, 0),
    Math.PI / 2,
  ); // an east wall runs along the hall z axis
  private static readonly ALONG = new THREE.Quaternion();
  private static readonly SCALE = new THREE.Vector3(1, 1, 1);

  private readonly centre: THREE.Vector3;
  private readonly uniforms: MazeUniforms;
  private readonly plainBay: WallBay;
  private readonly mirroredBay: WallBay; // every other bay
  private readonly jambs: StonePieces;
  private readonly heads: StonePieces;
  private readonly corners: readonly PierCorner[];
  private readonly lampStones: StonePieces;
  private readonly lamps: MazeLamps;
  private readonly matrix: THREE.Matrix4;
  private lampSpots: readonly THREE.Vector3[]; // from the maze centre
  private shownSink: number; // clocks the lanterns and pools were last moved for
  private shownRise: number;

  public readonly colliders: MazeColliders;
  public readonly pools: PoisonPools;

  public constructor(setup: MazeWallsSetup) {
    const { host, parent, centre, pieces, uniforms } = setup;
    const { cells, wallHeight, tops } = MAZE;
    this.centre = centre;
    this.uniforms = uniforms;
    this.matrix = new THREE.Matrix4();
    this.lampSpots = [];
    this.shownSink = Number.NaN;
    this.shownRise = Number.NaN;
    const wallDrop = wallHeight - tops.wall;
    this.plainBay = MazeWalls.bay(setup, false, wallDrop);
    this.mirroredBay = MazeWalls.bay(setup, true, wallDrop);
    const jambSpots = MazeWalls.jambSpots();
    this.jambs = new StonePieces(setup, {
      node: MazeWalls.PIER_NODE,
      count: jambSpots.length,
    });
    const pier = {
      node: MazeWalls.PIER_NODE,
      count: (cells - 1) ** 2,
      drop:
        Math.max(
          ...StonePieces.sourcesOf(pieces, MazeWalls.PIER_NODE).map(
            ({ geometry }) => pierHeight(geometry),
          ),
        ) - tops.pier,
    };
    this.heads = new StonePieces(setup, { ...pier, shape: pierHead });
    this.corners = PIER_QUARTERS.map((way) => ({
      way,
      stones: new StonePieces(setup, {
        ...pier,
        shape: (source) => pierQuarter(source, way),
      }),
    }));
    this.lampStones = new StonePieces(setup, {
      node: MazeWalls.LAMP_NODE,
      count: MAZE.lamps,
    });
    const [core] = StonePieces.sourcesOf(pieces, MazeWalls.LAMP_CORE_NODE);
    if (!core) throw new Error('The maze lantern needs a core');
    this.lamps = new MazeLamps(parent, core.geometry);
    this.pools = new PoisonPools(host, parent, centre);
    this.colliders = new MazeColliders(host, centre, jambSpots);
    for (const spot of jambSpots)
      this.put(this.jambs, spot, MazeWalls.ALONG, MazeWalls.FIXED);
    this.jambs.commit();
  }

  public place(plan: MazePlan, layout: MazeLayout): void {
    for (const stones of this.moving) stones.clear();
    this.placeWalls(plan);
    this.placePiers(plan);
    this.lampSpots = layout.lamps.map(lampSpot);
    for (const spot of this.lampSpots)
      this.put(this.lampStones, spot, MazeWalls.ALONG, nearOf(spot));
    for (const stones of this.moving) stones.commit();
    this.pools.place(layout.pools);
    this.shownSink = Number.NaN;
  }

  public update(delta: number): void {
    this.lamps.update(delta);
    const sink = this.uniforms.uSinkClock.value;
    const rise = this.uniforms.uRiseClock.value;
    if (sink === this.shownSink && rise === this.shownRise) return;
    this.shownSink = sink;
    this.shownRise = rise;
    const { x, y, z } = this.centre;
    this.lamps.setFeet(
      this.lampSpots.map((spot) => {
        const down = 1 - this.standing(nearOf(spot));
        return new THREE.Matrix4().makeTranslation(
          x + spot.x,
          y - down * MAZE.motion.depth,
          z + spot.z,
        );
      }),
    );
    this.pools.spread(this.standing);
  }

  public destroy(): void {
    this.colliders.destroy();
    this.pools.destroy();
    this.lamps.destroy();
    this.jambs.destroy();
    for (const stones of this.moving) stones.destroy();
  }

  private get moving(): readonly StonePieces[] {
    return [
      ...[this.plainBay, this.mirroredBay].flatMap(({ wall, runs }) => [
        wall,
        ...runs.values(),
      ]),
      this.heads,
      ...this.corners.map(({ stones }) => stones),
      this.lampStones,
    ];
  }

  private static bay(
    setup: MazeWallsSetup,
    isMirrored: boolean,
    drop: number,
  ): WallBay {
    const kind = {
      node: MazeWalls.WALL_NODE,
      count: 2 * MAZE.cells * (MAZE.cells - 1),
      drop,
    };
    const run = (side: WallSide): StonePieces =>
      new StonePieces(setup, {
        ...kind,
        shape: (source) => runPiece(source, side, isMirrored),
      });
    return {
      wall: new StonePieces(setup, {
        ...kind,
        shape: (source) => wallPiece(source, isMirrored),
      }),
      runs: new Map(MazeWalls.SIDES.map((side) => [side, run(side)])),
    };
  }

  private static jambSpots(): THREE.Vector3[] {
    const { cells } = MAZE;
    const middle = Math.floor(cells / 2);
    return [middle, middle + 1].flatMap((along) => [
      mazeSpot(along, 0),
      mazeSpot(along, cells),
      mazeSpot(0, along),
      mazeSpot(cells, along),
    ]);
  }

  private placeWalls({ segments, nodes }: MazePlan): void {
    for (const { column, row, isEast, near } of segments) {
      const isMirrored = Math.floor(isEast ? row : column) % 2 === 1;
      const bay = isMirrored ? this.mirroredBay : this.plainBay;
      const spot = mazeSpot(column, row);
      const turn = isEast ? MazeWalls.ACROSS : MazeWalls.ALONG;
      this.put(bay.wall, spot, turn, near);
      for (const [side, stones] of bay.runs) {
        const half = (isMirrored ? -side : side) / 2;
        const node = nodes.get(
          isEast ? nodeKey(column, row + half) : nodeKey(column + half, row),
        );
        if (!node || node.isPier || node.isRim) continue;
        this.put(stones, spot, turn, near);
      }
    }
  }

  private placePiers({ nodes }: MazePlan): void {
    for (const { column, row, x, z, isPier, near } of nodes.values()) {
      if (!isPier) continue;
      const spot = mazeSpot(column, row);
      this.put(this.heads, spot, MazeWalls.ALONG, near);
      for (const { way, stones } of this.corners) {
        const isInnerCorner = x.includes(way[0]) && z.includes(way[1]);
        if (!isInnerCorner) this.put(stones, spot, MazeWalls.ALONG, near);
      }
    }
  }

  private put(
    stones: StonePieces,
    spot: THREE.Vector3,
    turn: THREE.Quaternion,
    near: number,
  ): void {
    this.matrix.compose(spot.clone().add(this.centre), turn, MazeWalls.SCALE);
    stones.add(this.matrix, near);
  }

  private readonly standing = (near: number): number => {
    const { uMode, uRiseClock, uSinkClock } = this.uniforms;
    return uMode.value === 1
      ? risenBy(uRiseClock.value, near)
      : 1 - sunkBy(uSinkClock.value, near);
  };
}
