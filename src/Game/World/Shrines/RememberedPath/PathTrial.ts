import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import { REMEMBERED_PATH } from '../../../../Config/rememberedPath';
import type {
  FloorMapping,
  TrialTileLook,
} from '../../../../Types/rememberedPath';
import type {
  ShrineTrial,
  ShrineTrialEvents,
  ShrineTrialHost,
} from '../../../../Types/shrines';
import EventEmitter from '../../../Core/EventEmitter';
import FloorMarker from './FloorMarker';
import GridFrame from './GridFrame';
import MemoryTerminal from './MemoryTerminal';
import RememberedPath from './RememberedPath';
import TileGrid from './TileGrid';

export default class PathTrial implements ShrineTrial {
  private static readonly GRID_MARKER = 'tile_grid';
  private static readonly TERMINAL_MARKER = 'prop_terminal'; // the memory terminal's foot

  private readonly grid: TileGrid;
  private readonly path: RememberedPath;
  private readonly frame: GridFrame;
  private readonly terminal: MemoryTerminal;
  private readonly terminalPosition: THREE.Vector3; // hall-local
  private readonly terminalMarker: FloorMarker; // calls Inyo over until the first recall
  private hasBegun: boolean; // this attempt has a correct first step
  private hasRecalled: boolean; // the current path has been shown
  private misses: number; // misses on the current path

  private readonly glow: THREE.PointLight; // the screen lighting the stone around it

  public readonly events: EventEmitter<ShrineTrialEvents>;
  public readonly reflective: readonly THREE.MeshStandardMaterial[];

  public constructor(host: ShrineTrialHost, tile: TrialTileLook) {
    const { markers } = REMEMBERED_PATH;
    const parent = host.group;
    const bay = host.shell('bay');
    const floor = bay?.material;
    if (!bay || !(floor instanceof THREE.MeshStandardMaterial))
      throw new Error('The Remembered Path needs a baked floor bay');
    const gridCentre = new THREE.Vector3();
    host.marker(PathTrial.GRID_MARKER, gridCentre);
    PathTrial.addTileCollider(host, gridCentre);
    gridCentre.sub(parent.position);
    this.terminalPosition = new THREE.Vector3();
    const terminalYaw = host.marker(
      PathTrial.TERMINAL_MARKER,
      this.terminalPosition,
    );
    this.terminalPosition.sub(parent.position);
    this.events = new EventEmitter();
    this.hasBegun = false;
    this.hasRecalled = false;
    this.misses = 0;
    this.grid = new TileGrid({
      parent,
      centre: gridCentre,
      floor,
      mapping: PathTrial.floorMapping(bay.geometry),
      look: tile,
      shafts: host.shafts,
    });
    host.shadeBakedLight(this.grid.material);
    this.reflective = [this.grid.material];
    this.path = new RememberedPath(this.grid);
    this.frame = new GridFrame(parent, this.grid, tile.lamp);
    this.terminal = new MemoryTerminal(host.screen);
    const { light } = REMEMBERED_PATH.terminal;
    this.glow = new THREE.PointLight(
      this.terminal.color,
      light.intensity,
      light.distance,
    );
    this.glow.position
      .set(...light.offset)
      .applyAxisAngle(new THREE.Vector3(0, 1, 0), terminalYaw)
      .add(this.terminalPosition);
    parent.add(this.glow);
    this.terminalMarker = new FloorMarker(
      parent,
      markers.terminal.radius,
      markers.terminal.color,
    );
    this.terminalMarker.moveTo(this.terminalPosition, 0.04);
    this.terminalMarker.setTarget(1);
    this.placeStart();
    this.listen();
  }

  public get isSolved(): boolean {
    return this.grid.isSolved;
  }

  public prompt(feet: THREE.Vector3): string | null {
    const { reach, prompt } = REMEMBERED_PATH.terminal;
    const isNear =
      feet.distanceToSquared(this.terminalPosition) < reach * reach;
    return !this.grid.isSolved && isNear ? prompt : null;
  }

  public interact(): void {
    this.recall();
  }

  public recall(): void {
    this.path.reveal();
  }

  public settle(): void {
    this.solve();
  }

  public solve(): void {
    this.grid.solve();
  }

  public regenerate(): void {
    this.path.regenerate();
  }

  public restart(): void {
    return;
  }

  public update(feet: THREE.Vector3 | null, delta: number): void {
    this.grid.update(feet, delta);
    this.path.update(delta);
    this.frame.update(delta);
    this.terminalMarker.update(delta);
    this.glow.color.copy(this.terminal.color);
    const left = this.path.holdLeft;
    this.terminal.setCountdown(left === null ? null : Math.ceil(left));
  }

  public destroy(): void {
    this.path.destroy();
    this.grid.destroy();
    this.frame.destroy();
    this.terminal.destroy();
    this.terminalMarker.destroy();
    this.glow.removeFromParent();
    this.glow.dispose();
    this.events.destroy();
  }

  private static addTileCollider(
    host: ShrineTrialHost,
    centre: THREE.Vector3,
  ): void {
    const { grid } = REMEMBERED_PATH;
    const pitch = grid.tile + grid.gap;
    host.addCollider(
      RAPIER.ColliderDesc.cuboid(
        (grid.cols * pitch) / 2,
        grid.height / 2,
        (grid.rows * pitch) / 2,
      ).setTranslation(centre.x, centre.y + grid.height / 2, centre.z),
    );
  }

  private static floorMapping(bay: THREE.BufferGeometry): FloorMapping {
    const position = bay.getAttribute('position');
    const light = bay.getAttribute('uv1');
    let low = 0;
    let high = 0;
    for (let i = 1; i < position.count; i++) {
      const sum = position.getX(i) + position.getZ(i);
      if (sum < position.getX(low) + position.getZ(low)) low = i;
      if (sum > position.getX(high) + position.getZ(high)) high = i;
    }
    const lightScale = new THREE.Vector2(
      (light.getX(high) - light.getX(low)) /
        (position.getX(high) - position.getX(low)),
      (light.getY(high) - light.getY(low)) /
        (position.getZ(high) - position.getZ(low)),
    );
    return {
      lightOrigin: new THREE.Vector2(
        light.getX(low) - position.getX(low) * lightScale.x,
        light.getY(low) - position.getZ(low) * lightScale.y,
      ),
      lightScale,
    };
  }

  private placeStart(): void {
    const { start } = this.path;
    this.grid.setBeacon(start);
  }

  private startTarget(): number {
    return this.hasRecalled && !this.hasBegun
      ? REMEMBERED_PATH.markers.start.opacity
      : 0;
  }

  private listen(): void {
    const { path, grid } = this;
    path.events.on('reveal', this.handleReveal);
    path.events.on('hide', this.handleHide);
    path.events.on('begin', this.handleBegin);
    path.events.on('progress', this.handleProgress);
    path.events.on('wrong', this.handleWrong);
    path.events.on('regenerate', this.handleRegenerate);
    path.events.on('reset', this.endAttempt);
    path.events.on('abort', this.endAttempt);
    grid.events.on('solve', this.handleSolve);
  }

  private readonly handleReveal = (): void => {
    if (this.hasBegun) this.endAttempt();
    this.hasRecalled = true;
    this.terminalMarker.setTarget(0);
    this.grid.setBeaconTarget(this.startTarget());
    this.terminal.setCountdown(null);
    this.terminal.setMode('showing');
  };

  private readonly handleHide = (): void => {
    if (this.grid.isLocked) return;
    this.terminal.setMode(this.hasBegun ? 'walking' : 'ready');
    this.grid.setBeaconTarget(this.startTarget());
  };

  private readonly handleBegin = (): void => {
    this.hasBegun = true;
    this.terminal.setRows(0, this.grid.rows);
    this.terminal.setMode('walking');
    this.grid.setBeaconTarget(0);
  };

  private readonly handleProgress = ({
    row,
    rows,
  }: {
    readonly row: number;
    readonly rows: number;
  }): void => {
    this.terminal.setRows(row + 1, rows);
    this.frame.setProgress(row + 1);
  };

  private readonly handleWrong = ({
    triesLeft,
  }: {
    readonly triesLeft: number;
  }): void => {
    const { assistAfter, assistStep, assistMax } = REMEMBERED_PATH.path;
    this.terminal.setTries(triesLeft);
    this.terminal.setMode('failed');
    this.misses++;
    const bonus =
      Math.min(assistMax, Math.max(0, this.misses - assistAfter)) * assistStep;
    if (bonus > this.path.extraHold) this.path.extraHold = bonus;
  };

  private readonly handleRegenerate = (): void => {
    this.hasRecalled = false;
    this.hasBegun = false;
    this.misses = 0;
    this.placeStart();
    this.grid.setBeaconTarget(0);
    this.terminal.setTries(null);
    this.terminal.setMode('ready');
    this.terminalMarker.setTarget(1);
    this.frame.setProgress(0);
  };

  private readonly endAttempt = (): void => {
    this.hasBegun = false;
    if (!this.path.isRevealing) this.terminal.setMode('ready');
    this.frame.setProgress(0);
    this.terminalMarker.setTarget(1);
    this.grid.setBeaconTarget(this.startTarget());
  };

  private readonly handleSolve = (): void => {
    this.terminal.setMode('solved');
    this.frame.setSolved(true);
    this.terminalMarker.setTarget(0);
    this.grid.setBeaconTarget(0);
    this.events.emit('solved');
  };
}
