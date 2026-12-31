import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import { REMEMBERED_PATH } from '../../../../Config/rememberedPath';
import { SHRINE_COACH } from '../../../../Config/shrineHud';
import type { ToastRequest } from '../../../../Types/hud';
import type {
  FloorMapping,
  PathCell,
  RememberedPathEvents,
  TileGridEvents,
  TrialTileLook,
} from '../../../../Types/rememberedPath';
import type { TrialHudView } from '../../../../Types/shrineHud';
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
  private static readonly TERMINAL_MARKER = 'prop_terminal';

  private readonly grid: TileGrid;
  private readonly path: RememberedPath;
  private readonly frame: GridFrame;
  private readonly terminal: MemoryTerminal;
  private readonly terminalPosition: THREE.Vector3; // hall-local
  private readonly terminalMarker: FloorMarker;
  private hasBegun: boolean;
  private hasRecalled: boolean;
  private misses: number;

  private readonly glow: THREE.PointLight;
  private line: string | null;
  private hasToldEarly: boolean;
  private hasToldCasual: boolean;
  private isLongerLook: boolean; // the next reveal is held longer, say so then
  private nudgeLeft: number;

  public readonly events: EventEmitter<ShrineTrialEvents>;
  public readonly reflective: readonly THREE.MeshStandardMaterial[];
  public readonly title: string;
  public readonly hud: TrialHudView;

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
    this.title = SHRINE_COACH.path.title;
    this.line = SHRINE_COACH.path.recall;
    this.hasToldEarly = false;
    this.hasToldCasual = false;
    this.isLongerLook = false;
    this.nudgeLeft = SHRINE_COACH.path.nudgeEvery;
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
    this.hud = {
      timer: null,
      ladder: null,
      pathMap: null,
      mazeMap: null,
      wind: null,
    };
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
  public get tileEvents(): EventEmitter<TileGridEvents> {
    return this.grid.events;
  }

  public get pathEvents(): EventEmitter<RememberedPathEvents> {
    return this.path.events;
  }

  public get isSolved(): boolean {
    return this.grid.isSolved;
  }

  public get objective(): string | null {
    return this.line;
  }

  public get progress(): number {
    const ladder = this.hud.ladder;
    if (this.grid.isSolved) return 1;
    return ladder ? ladder.reached / ladder.rows : 0;
  }

  public prompt(feet: THREE.Vector3): string | null {
    const { reach, prompt, promptAgain, promptLast } = REMEMBERED_PATH.terminal;
    const isNear =
      feet.distanceToSquared(this.terminalPosition) < reach * reach;
    if (this.grid.isSolved || this.path.isRevealing || !isNear) return null;
    if (this.path.isLookFree) return prompt;
    return this.path.triesLeft > 1 ? promptAgain : promptLast;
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
    this.updateHud();
    this.nudge(delta);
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

  private updateHud(): void {
    const phase = this.path.revealPhase;
    const { hud } = this;
    if (!phase) {
      hud.timer = null;
      hud.pathMap = null;
      return;
    }
    const { urgent, revealHold } = REMEMBERED_PATH.path;
    const fraction = phase === 'trail' ? 1 : this.path.holdFraction;
    const timer = hud.timer ?? { fraction, label: '', isUrgent: false };
    timer.fraction = phase === 'fade' ? 0 : fraction;
    timer.label = SHRINE_COACH.path.timer[phase];
    timer.isUrgent =
      phase === 'fade' ||
      (phase === 'hold' &&
        fraction * (revealHold + this.path.extraHold) < urgent);
    hud.timer = timer;
    const map = hud.pathMap ?? {
      cols: this.grid.cols,
      rows: this.grid.rows,
      path: this.path.path,
      shown: this.path.shownTiles,
      isStepped: this.isStepped,
      playerCell: -1,
    };
    map.path = this.path.path;
    map.shown = this.path.shownTiles;
    map.playerCell = this.grid.currentCell;
    hud.pathMap = map;
  }

  private nudge(delta: number): void {
    if (this.hasRecalled || this.grid.isSolved) return;
    this.nudgeLeft -= delta;
    if (this.nudgeLeft > 0) return;
    this.nudgeLeft = SHRINE_COACH.path.nudgeEvery;
    this.say({ text: SHRINE_COACH.path.nudge, icon: 'eye', hold: 5.2 });
  }

  private say(toast: ToastRequest): void {
    this.events.emit('toast', toast);
  }

  private static triesText(triesLeft: number): string {
    const { tries } = SHRINE_COACH.path;
    if (triesLeft > 1) return `${String(triesLeft)} ${tries.many}`;
    return triesLeft === 1 ? tries.last : tries.none;
  }

  private readonly isStepped = (cell: PathCell): boolean => {
    const state = this.grid.state(cell);
    return state === 'safe' || state === 'current';
  };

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
    path.events.on('abort', this.handleAbort);
    path.events.on('early', this.handleEarly);
    path.events.on('casual', this.handleCasual);
    grid.events.on('solve', this.handleSolve);
  }

  private readonly handleReveal = ({
    triesLeft,
  }: {
    readonly triesLeft: number | null;
  }): void => {
    const { path } = SHRINE_COACH;
    if (triesLeft !== null) {
      this.terminal.setTries(triesLeft);
      const text = `${path.paidLook} · ${PathTrial.triesText(triesLeft)}`;
      this.say({ text, icon: 'eye', hold: 3.6 });
    } else if (this.hasBegun)
      this.say({ text: path.showsAgain, icon: 'steps', hold: 3.6 });
    if (this.hasBegun) this.endAttempt();
    if (this.isLongerLook) {
      this.isLongerLook = false;
      this.say({ text: path.longer, icon: 'eye', hold: 3.2 });
    }
    this.hasToldEarly = false;
    this.line = path.memorise;
    this.hasRecalled = true;
    this.terminalMarker.setTarget(0);
    this.grid.setBeaconTarget(this.startTarget());
    this.terminal.setCountdown(null);
    this.terminal.setMode('showing');
  };

  private readonly handleHide = (): void => {
    if (this.grid.isLocked) return;
    this.line = SHRINE_COACH.path.walk;
    this.terminal.setMode(this.hasBegun ? 'walking' : 'ready');
    this.grid.setBeaconTarget(this.startTarget());
  };

  private readonly handleBegin = (): void => {
    this.hasBegun = true;
    this.line = SHRINE_COACH.path.stay;
    this.hud.ladder = { reached: 0, rows: this.grid.rows };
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
    this.hud.ladder = { reached: row + 1, rows };
    const { halfway, oneRow } = SHRINE_COACH.path;
    if (row + 1 === Math.ceil(rows / 2))
      this.say({ text: halfway, icon: 'steps', hold: 2.6 });
    else if (row === rows - 2)
      this.say({ text: oneRow, kind: 'good', icon: 'check', hold: 2.4 });
  };

  private readonly handleWrong = ({
    steps,
    triesLeft,
  }: {
    readonly steps: number;
    readonly triesLeft: number;
  }): void => {
    const coach = SHRINE_COACH.path;
    const tries = PathTrial.triesText(triesLeft);
    this.events.emit('failed');
    if (!this.hasRecalled) {
      this.say({
        text: `${coach.notOnPath} · ${tries}`,
        kind: 'warn',
        icon: 'tile',
        hold: 4.6,
      });
      this.line = coach.recallUnseen;
    } else {
      const got = steps === 1 ? '1 tile' : `${String(steps)} tiles`;
      const text =
        steps > 0
          ? `${coach.wrong}, ${got} right before that · ${tries}`
          : `${coach.wrong} · ${tries}`;
      this.say({ text, kind: 'warn', icon: 'tile', hold: 4.6 });
      this.line = steps > 0 ? coach.recallFlash : coach.recallRetry;
    }
    const { assistAfter, assistStep, assistMax } = REMEMBERED_PATH.path;
    this.terminal.setTries(triesLeft);
    this.terminal.setMode('failed');
    this.misses++;
    const bonus =
      Math.min(assistMax, Math.max(0, this.misses - assistAfter)) * assistStep;
    if (bonus <= this.path.extraHold) return;
    this.path.extraHold = bonus;
    this.isLongerLook = true;
  };

  private readonly handleRegenerate = (): void => {
    this.hasRecalled = false;
    this.hasBegun = false;
    this.misses = 0;
    this.isLongerLook = false;
    this.hasToldCasual = false;
    this.hud.ladder = null;
    this.line = SHRINE_COACH.path.recallNew;
    this.say({ text: SHRINE_COACH.path.changed, icon: 'shrine', hold: 4.8 });
    this.placeStart();
    this.grid.setBeaconTarget(0);
    this.terminal.setTries(null);
    this.terminal.setMode('ready');
    this.terminalMarker.setTarget(1);
    this.frame.setProgress(0);
  };

  private readonly endAttempt = (): void => {
    this.hasBegun = false;
    this.hud.ladder = null;
    if (!this.path.isRevealing) this.terminal.setMode('ready');
    this.frame.setProgress(0);
    this.terminalMarker.setTarget(1);
    this.grid.setBeaconTarget(this.startTarget());
  };

  private readonly handleAbort = (): void => {
    this.endAttempt();
    this.line = SHRINE_COACH.path.walk;
    this.say({ text: SHRINE_COACH.path.abandoned, icon: 'steps', hold: 3.6 });
  };

  private readonly handleEarly = (): void => {
    if (this.hasToldEarly) return;
    this.hasToldEarly = true;
    this.say({ text: SHRINE_COACH.path.early, icon: 'eye', hold: 3 });
  };

  private readonly handleCasual = (): void => {
    if (this.hasToldCasual || this.hasRecalled) return;
    this.hasToldCasual = true;
    this.say({ text: SHRINE_COACH.path.casual, icon: 'shrine', hold: 4.8 });
  };

  private readonly handleSolve = (): void => {
    this.line = null;
    this.hud.ladder = null;
    this.terminal.setMode('solved');
    this.frame.setSolved(true);
    this.terminalMarker.setTarget(0);
    this.grid.setBeaconTarget(0);
    this.events.emit('solved');
  };
}
