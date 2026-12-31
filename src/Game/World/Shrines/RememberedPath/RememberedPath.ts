import { REMEMBERED_PATH } from '../../../../Config/rememberedPath';
import type {
  PathCell,
  RememberedPathEvents,
  RevealPhase,
} from '../../../../Types/rememberedPath';
import EventEmitter from '../../../Core/EventEmitter';
import { seededRandom } from '../../../Utils/random';
import { generatePath } from './generatePath';
import type TileGrid from './TileGrid';

interface Ghost {
  readonly cells: readonly PathCell[];
  readonly shown: Uint8Array;
  elapsed: number;
}

export default class RememberedPath {
  private readonly grid: TileGrid;
  private onPath: Set<number>; // tile indices of the path
  private shown: Uint8Array;
  private last: PathCell | null;
  private trail: PathCell[];
  private ghost: Ghost | null; // replay of the tiles got right before a miss
  private furthestRow: number;
  private blinkTimer: number;
  private offFloorTime: number;
  private revealTime: number;
  private fails: number; // tries used, by wrong tiles and extra looks

  public readonly events: EventEmitter<RememberedPathEvents>;
  public path: PathCell[];
  public start: PathCell;
  public isRevealing: boolean;
  public isLookFree: boolean; // one look per try, a wrong tile gives the next
  public extraHold: number;

  public constructor(grid: TileGrid) {
    this.grid = grid;
    this.events = new EventEmitter();
    this.path = [];
    this.start = { col: 0, row: 0 };
    this.onPath = new Set();
    this.shown = new Uint8Array(0);
    this.last = null;
    this.trail = [];
    this.ghost = null;
    this.furthestRow = -1;
    this.blinkTimer = 0;
    this.offFloorTime = 0;
    this.revealTime = 0;
    this.fails = 0;
    this.isRevealing = false;
    this.isLookFree = true;
    this.extraHold = 0;
    this.setPath(RememberedPath.freshPath(grid));
    grid.events.on('step', this.handleStep);
    grid.events.on('reset', this.handleReset);
  }

  public get triesLeft(): number {
    return Math.max(0, REMEMBERED_PATH.path.maxTries - this.fails);
  }

  public get isArmed(): boolean {
    return this.last !== null;
  }

  public get revealPhase(): RevealPhase | null {
    if (!this.isRevealing) return null;
    if (this.revealTime < this.trailEnd) return 'trail';
    return this.revealTime < this.offStart ? 'hold' : 'fade';
  }

  public get holdFraction(): number {
    const hold = REMEMBERED_PATH.path.revealHold + this.extraHold;
    return Math.max(0, Math.min(1, (this.offStart - this.revealTime) / hold));
  }

  public get shownTiles(): Uint8Array {
    return this.shown;
  }

  public get holdLeft(): number | null {
    if (!this.isRevealing || this.revealTime < this.trailEnd) return null;
    return Math.max(0, this.offStart - this.revealTime);
  }

  private get trailEnd(): number {
    return this.path.length * REMEMBERED_PATH.path.stepOn;
  }

  private get offStart(): number {
    return this.trailEnd + REMEMBERED_PATH.path.revealHold + this.extraHold;
  }

  private get revealLength(): number {
    return this.offStart + this.path.length * REMEMBERED_PATH.path.stepOff;
  }

  public reveal(): void {
    if (this.grid.isLocked || this.isRevealing) return;
    const isPaid = !this.isLookFree;
    if (isPaid) this.fails++;
    if (this.triesLeft === 0) {
      this.regenerate();
      return;
    }
    if (this.last) this.abandon();
    this.isLookFree = false;
    this.isRevealing = true;
    this.revealTime = 0;
    this.events.emit('reveal', { triesLeft: isPaid ? this.triesLeft : null });
  }

  public regenerate(): void {
    this.fails = 0;
    this.isLookFree = true;
    this.extraHold = 0;
    this.ghost = null;
    this.last = null;
    this.furthestRow = -1;
    this.trail = [];
    this.isRevealing = false;
    this.setPath(RememberedPath.freshPath(this.grid));
    this.grid.setAll('idle');
    this.grid.clearCurrent();
    this.events.emit('regenerate');
  }

  public update(delta: number): void {
    this.updateGhost(delta);
    this.watchAbandon(delta);
    if (!this.isRevealing) return;
    const { urgent, blinkEvery, stepOn, stepOff } = REMEMBERED_PATH.path;
    this.revealTime += delta;
    const offStart = this.offStart;
    if (this.revealTime > offStart - urgent && this.revealTime < offStart) {
      this.blinkTimer -= delta;
      if (this.blinkTimer <= 0) {
        this.blinkTimer = blinkEvery;
        for (const cell of this.path)
          if (this.grid.state(cell) === 'hint')
            this.grid.pulse(cell, REMEMBERED_PATH.path.blinkPulse);
      }
    }
    const path = this.path;
    for (let i = 0; i < path.length; i++) {
      const cell = path[i];
      if (!cell) continue;
      const isVisible =
        this.revealTime >= i * stepOn &&
        this.revealTime < offStart + i * stepOff;
      this.showTile(
        cell,
        i,
        isVisible,
        this.shown,
        REMEMBERED_PATH.path.revealPulse,
      );
    }
    if (this.revealTime >= this.revealLength) this.stopReveal();
  }

  public destroy(): void {
    this.grid.events.off('step', this.handleStep);
    this.grid.events.off('reset', this.handleReset);
    this.events.destroy();
  }

  private setPath(path: PathCell[]): void {
    const first = path[0];
    if (!first) throw new Error('A remembered path needs tiles');
    this.path = path;
    this.start = first;
    this.onPath = new Set(path.map((cell) => this.grid.index(cell)));
    this.shown = new Uint8Array(path.length);
  }

  private showTile(
    cell: PathCell,
    index: number,
    isVisible: boolean,
    shown: Uint8Array,
    pulse: number,
  ): void {
    if (isVisible === (shown[index] === 1)) return;
    shown[index] = isVisible ? 1 : 0;
    const state = this.grid.state(cell);
    if (state === 'safe' || state === 'current') return;
    this.grid.setState(cell, isVisible ? 'hint' : 'idle');
    if (isVisible) this.grid.pulse(cell, pulse);
  }

  private stopReveal(): void {
    if (!this.isRevealing) return;
    this.isRevealing = false;
    this.shown.fill(0);
    this.events.emit('hide');
  }

  private startGhost(): void {
    if (this.trail.length === 0) return;
    this.ghost = {
      cells: this.trail.slice(),
      shown: new Uint8Array(this.trail.length),
      elapsed: 0,
    };
  }

  private cancelGhost(): void {
    const ghost = this.ghost;
    if (!ghost) return;
    this.ghost = null;
    ghost.cells.forEach((cell, i) => {
      if (ghost.shown[i] && this.grid.state(cell) === 'hint')
        this.grid.setState(cell, 'idle');
    });
  }

  private updateGhost(delta: number): void {
    const ghost = this.ghost;
    if (!ghost) return;
    const { ghostStep, ghostHold } = REMEMBERED_PATH.path;
    ghost.elapsed += delta;
    let isLive = false;
    const cells = ghost.cells;
    for (let i = 0; i < cells.length; i++) {
      const cell = cells[i];
      if (!cell) continue;
      const end = ghostHold + i * ghostStep;
      if (ghost.elapsed < end) isLive = true;
      const isVisible = ghost.elapsed >= i * ghostStep && ghost.elapsed < end;
      this.showTile(
        cell,
        i,
        isVisible,
        ghost.shown,
        REMEMBERED_PATH.path.ghostPulse,
      );
    }
    if (!isLive) this.ghost = null;
  }

  private watchAbandon(delta: number): void {
    if (!this.last || this.grid.isLocked || this.isRevealing) {
      this.offFloorTime = 0;
      return;
    }
    this.offFloorTime =
      this.grid.currentCell === -1 ? this.offFloorTime + delta : 0;
    if (this.offFloorTime > REMEMBERED_PATH.path.abortAfter) {
      this.abandon();
      this.events.emit('abort');
    }
  }

  private abandon(): void {
    this.offFloorTime = 0;
    this.stopReveal();
    this.cancelGhost();
    this.grid.setAll('idle');
    this.grid.clearCurrent();
    this.last = null;
    this.furthestRow = -1;
    this.trail = [];
  }

  private isValid(cell: PathCell): boolean {
    if (!this.onPath.has(this.grid.index(cell))) return false;
    if (!this.last)
      return cell.col === this.start.col && cell.row === this.start.row;
    return (
      Math.abs(cell.col - this.last.col) <= 1 &&
      Math.abs(cell.row - this.last.row) <= 1
    );
  }

  private readonly handleStep = (cell: PathCell): void => {
    if (this.isRevealing) {
      this.events.emit('early');
      return;
    }
    const isStart = cell.col === this.start.col && cell.row === this.start.row;
    if (!this.last && !isStart) {
      this.grid.pulse(cell, 0.3);
      this.events.emit('casual');
      return;
    }
    if (!this.isValid(cell)) {
      this.stopReveal();
      this.cancelGhost();
      this.fails++;
      this.isLookFree = true;
      this.events.emit('wrong', {
        steps: this.trail.length,
        triesLeft: this.triesLeft,
      });
      this.grid.fail(cell);
      return;
    }
    if (!this.last) {
      this.cancelGhost();
      this.events.emit('begin');
    }
    this.last = cell;
    if (
      !this.trail.some(({ col, row }) => col === cell.col && row === cell.row)
    )
      this.trail.push(cell);
    this.grid.markSafe(cell);
    this.events.emit('step', cell);
    if (cell.row > this.furthestRow) {
      this.furthestRow = cell.row;
      this.events.emit('progress', { row: cell.row, rows: this.grid.rows });
    }
    const end = this.path[this.path.length - 1];
    if (end?.col === cell.col && end.row === cell.row) this.grid.solve();
  };

  private readonly handleReset = (): void => {
    const isSpent = this.fails >= REMEMBERED_PATH.path.maxTries;
    if (!isSpent) this.startGhost();
    this.last = null;
    this.furthestRow = -1;
    this.trail = [];
    this.events.emit('reset');
    if (isSpent) this.regenerate();
  };

  private static freshPath(grid: TileGrid): PathCell[] {
    const seed = Math.floor(Math.random() * 0xffffffff);
    return generatePath(grid.rows, grid.cols, seededRandom(seed));
  }
}
