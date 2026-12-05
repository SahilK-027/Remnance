import * as THREE from 'three';
import { REMEMBERED_PATH } from '../../../../Config/rememberedPath';
import type {
  PathTrialEvents,
  PathTrialSetup,
} from '../../../../Types/rememberedPath';
import EventEmitter from '../../../Core/EventEmitter';
import FloorMarker from './FloorMarker';
import GridFrame from './GridFrame';
import MemoryTerminal from './MemoryTerminal';
import RememberedPath from './RememberedPath';
import TileGrid from './TileGrid';

export default class PathTrial {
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

  public readonly events: EventEmitter<PathTrialEvents>;

  public constructor(setup: PathTrialSetup) {
    const { markers } = REMEMBERED_PATH;
    this.events = new EventEmitter();
    this.hasBegun = false;
    this.hasRecalled = false;
    this.misses = 0;
    this.grid = new TileGrid(
      setup.parent,
      setup.gridCentre,
      setup.floor,
      setup.floorMapping,
      setup.tile,
    );
    this.path = new RememberedPath(this.grid);
    this.frame = new GridFrame(setup.parent, this.grid, setup.tile.lamp);
    this.terminal = new MemoryTerminal(setup.screen);
    this.terminalPosition = setup.terminal.clone();
    const { light } = REMEMBERED_PATH.terminal;
    this.glow = new THREE.PointLight(
      this.terminal.color,
      light.intensity,
      light.distance,
    );
    this.glow.position
      .set(...light.offset)
      .applyAxisAngle(new THREE.Vector3(0, 1, 0), setup.terminalYaw)
      .add(setup.terminal);
    setup.parent.add(this.glow);
    this.terminalMarker = new FloorMarker(
      setup.parent,
      markers.terminal.radius,
      markers.terminal.color,
    );
    this.terminalMarker.moveTo(this.terminalPosition, 0.04);
    this.terminalMarker.setTarget(1);
    this.placeStart();
    this.listen();
  }

  public get tileMaterial(): THREE.MeshStandardMaterial {
    return this.grid.material;
  }

  public get isSolved(): boolean {
    return this.grid.isSolved;
  }

  public canRecall(feet: THREE.Vector3): boolean {
    const reach = REMEMBERED_PATH.terminal.reach;
    return (
      !this.grid.isSolved &&
      feet.distanceToSquared(this.terminalPosition) < reach * reach
    );
  }

  public recall(): void {
    this.path.reveal();
  }

  public solve(): void {
    this.grid.solve();
  }

  public regenerate(): void {
    this.path.regenerate();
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
