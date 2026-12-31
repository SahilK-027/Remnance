import * as THREE from 'three';
import { MAZE } from '../../../../Config/maze';
import type { MazeSequenceEvents, MazeUniforms } from '../../../../Types/maze';
import EventEmitter from '../../../Core/EventEmitter';
import { RISE_TOTAL, SINK_TOTAL } from './mazeMotion';

type SequenceRun = 'change' | 'close' | 'sink';

export default class MazeSequence {
  private static readonly QUIET = 99; // a clock value long after or before anything moves
  private static readonly SIGNAL_GONE = 2;
  private static readonly KNOCK = 0.9; // share of the signal's run at which the barrier answers
  private static readonly SLOTS_COOL = 1.6; // time the emptied slots keep glowing
  private static readonly OPEN_REST = 0.8;

  private run: SequenceRun | null;
  private time: number;
  private isFirst: boolean; // no walls stand yet, so none sink
  private isClosing: boolean; // the barriers were open and grow back during a change
  private hasStartedWalls: boolean;
  private hasSwapped: boolean;
  private hasShownMap: boolean;
  private hasClosedMap: boolean;
  private hasOpened: boolean;
  private hasSunk: boolean;

  public readonly uniforms: MazeUniforms;
  public readonly events: EventEmitter<MazeSequenceEvents>;

  public constructor() {
    const { color, hot, dust } = MAZE.light;
    this.run = null;
    this.time = 0;
    this.isFirst = false;
    this.isClosing = false;
    this.hasStartedWalls = true;
    this.hasSwapped = true;
    this.hasShownMap = true;
    this.hasClosedMap = true;
    this.hasOpened = true;
    this.hasSunk = true;
    this.uniforms = {
      uTime: { value: 0 },
      uSinkClock: { value: -1 },
      uRiseClock: { value: MazeSequence.QUIET },
      uRising: { value: 1 },
      uMode: { value: 1 },
      uFinish: { value: 0 },
      uSignal: { value: MazeSequence.SIGNAL_GONE },
      uKnock: { value: MazeSequence.QUIET },
      uShown: { value: 1 },
      uBreak: { value: 0 },
      uColor: { value: new THREE.Color(color) },
      uHot: { value: new THREE.Color(hot) },
      uDust: { value: new THREE.Color(dust) },
    };
    this.events = new EventEmitter();
  }

  public get mapLeft(): number {
    return Math.max(0, this.mapAt + MAZE.motion.map - this.time);
  }

  public hideWalls(): void {
    this.rest();
    this.uniforms.uRiseClock.value = -MazeSequence.QUIET;
  }

  public change(isFirst: boolean): void {
    const { uBreak, uShown } = this.uniforms;
    this.rest();
    this.isClosing = uBreak.value > 0;
    uBreak.value = 0;
    uShown.value = this.isClosing ? 0 : 1;
    this.isFirst = isFirst;
    this.hasStartedWalls = false;
    this.hasSwapped = false;
    this.hasShownMap = false;
    this.hasClosedMap = false;
    this.hasOpened = false;
    this.start('change');
    if (!isFirst) return;
    this.swap();
    this.uniforms.uRiseClock.value = -MazeSequence.QUIET;
  }

  public close(): void {
    this.rest();
    this.uniforms.uShown.value = 0;
    this.uniforms.uBreak.value = 0;
    this.start('close');
  }

  public halt(): void {
    if (!this.hasSwapped) this.swap();
    this.rest();
    this.uniforms.uShown.value = 1;
    this.uniforms.uBreak.value = 0;
  }

  public finish(): void {
    this.lower();
    this.events.emit('wallsMoved', 'solved');
  }

  public settle(): void {
    this.lower();
    this.time = MazeSequence.QUIET;
    this.tickSink();
  }

  public update(delta: number): void {
    this.uniforms.uTime.value += delta;
    if (!this.run) return;
    this.time += delta;
    switch (this.run) {
      case 'change':
        this.tickChange();
        break;
      case 'close':
        this.tickClose();
        break;
      case 'sink':
        this.tickSink();
        break;
    }
  }

  public destroy(): void {
    this.events.destroy();
  }

  private get swapAt(): number {
    const { signal, swapAfter } = MAZE.motion;
    return this.isFirst ? 0 : signal + SINK_TOTAL + swapAfter;
  }

  private get riseAt(): number {
    const { signal, trace } = MAZE.motion;
    return (this.isFirst ? signal : this.swapAt) + trace.lead;
  }

  private get mapAt(): number {
    return this.riseAt + RISE_TOTAL + MAZE.motion.rest;
  }

  private lower(): void {
    const { uniforms } = this;
    this.rest();
    uniforms.uMode.value = 0;
    uniforms.uRising.value = 0;
    uniforms.uRiseClock.value = -MazeSequence.QUIET;
    uniforms.uSinkClock.value = 0;
    uniforms.uFinish.value = 1;
    uniforms.uBreak.value = 1;
    this.hasSunk = false;
    this.start('sink');
  }

  private start(run: SequenceRun): void {
    this.run = run;
    this.time = 0;
  }

  private rest(): void {
    const { uniforms } = this;
    this.run = null;
    uniforms.uFinish.value = 0;
    uniforms.uSinkClock.value = -1;
    uniforms.uRiseClock.value = MazeSequence.QUIET;
    uniforms.uRising.value = 1;
    uniforms.uMode.value = 1;
    uniforms.uKnock.value = MazeSequence.QUIET;
    uniforms.uSignal.value = MazeSequence.SIGNAL_GONE;
  }

  private swap(): void {
    this.hasSwapped = true;
    this.uniforms.uMode.value = 1;
    this.uniforms.uRising.value = 1;
    this.events.emit('swapped');
  }

  private tickChange(): void {
    const { map, openAfter, open, walkAt } = MAZE.motion;
    const { time, mapAt } = this;
    const openAt = mapAt + map + openAfter;
    this.tickSignal();
    if (this.isClosing) this.growBarriers();
    this.tickWalls();
    const wallsAt = this.isFirst ? this.riseAt : MAZE.motion.signal;
    if (!this.hasStartedWalls && time >= wallsAt) {
      this.hasStartedWalls = true;
      this.events.emit('wallsMoved', this.isFirst ? 'rise' : 'rebuild');
    }
    if (!this.hasShownMap && time >= mapAt) {
      this.hasShownMap = true;
      this.events.emit('mapShown');
    }
    if (!this.hasClosedMap && time >= mapAt + map) {
      this.hasClosedMap = true;
      this.events.emit('mapClosed');
    }
    if (time >= openAt)
      this.uniforms.uBreak.value = Math.min(1, (time - openAt) / open);
    if (!this.hasOpened && time >= openAt + open * walkAt) {
      this.hasOpened = true;
      this.events.emit('opened');
    }
    if (time >= openAt + open + MazeSequence.OPEN_REST) this.rest();
  }

  private tickSignal(): void {
    const { signal } = MAZE.motion;
    const { uSignal, uKnock } = this.uniforms;
    const share = this.time / signal;
    const knock = this.time - signal * MazeSequence.KNOCK;
    uSignal.value =
      share < 1
        ? share * share * (1.8 - 0.8 * share) * 0.4 + share * 0.6
        : share;
    uKnock.value = knock > 0 ? knock : MazeSequence.QUIET;
  }

  private tickWalls(): void {
    const { signal } = MAZE.motion;
    const { uniforms, time } = this;
    if (time < signal) return;
    if (this.isFirst) {
      uniforms.uRiseClock.value = time - this.riseAt;
      return;
    }
    const sinking = time - signal;
    const isCool = sinking > SINK_TOTAL + MazeSequence.SLOTS_COOL;
    uniforms.uSinkClock.value = isCool ? -1 : sinking;
    if (time < this.swapAt) {
      uniforms.uMode.value = 0;
      uniforms.uRising.value = 0;
      uniforms.uRiseClock.value = -MazeSequence.QUIET;
      return;
    }
    if (!this.hasSwapped) this.swap();
    uniforms.uRiseClock.value = time - this.riseAt;
  }

  private tickClose(): void {
    this.growBarriers();
    if (this.uniforms.uShown.value >= 1) this.run = null;
  }

  private growBarriers(): void {
    this.uniforms.uShown.value = Math.min(1, this.time / MAZE.motion.close);
  }

  private tickSink(): void {
    const clock = this.time * MAZE.motion.solvedPace;
    this.uniforms.uSinkClock.value = clock;
    if (this.hasSunk || clock < SINK_TOTAL) return;
    this.hasSunk = true;
    this.events.emit('sunk');
  }
}
