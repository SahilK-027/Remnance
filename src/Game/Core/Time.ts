import type { FrameCap } from '../../Types/core';

/**
 * Handles: capped delta, elapsed time, fixed 60 Hz physics steps and frame pacing.
 * How it works: docs/HOW_IT_WORKS/02_TIME.md
 */
export default class Time {
  private static readonly MAX_DELTA = 0.05; // s, game never advances more than this per frame
  private static readonly FIXED_DELTA = 1 / 60; // s, how far physics steps forward each time it runs
  private static readonly MAX_ACCUMULATOR = 0.2; // stops a stall queuing a burst of steps
  private static readonly REFRESH_SAMPLES = 120; // frame gaps used to measure the screen's refresh time
  private static readonly REFRESH_PERCENTILE = 0.1; // use the 10th-percentile gap from the sorted samples, so late frames don't count
  private static readonly MIN_REFRESH_MS = 4; // ms, safety floor in case the percentile lands on a glitchy tiny gap
  private static readonly LATE_GAP_MULTIPLIER = 1.5; // gap more than refreshMs × 1.5 will be considered as a missed refresh
  private static readonly JUDDER_CHECK_MS = 3000; // watch this long before deciding to cap frame rate
  private static readonly JUDDER_MIN_FRAMES = 30; // a check needs at least this many frames to decide
  private static readonly LATE_RATIO = 0.2; // if 20% or more of the frames in a check were late, it counts as judder
  private static readonly PROBE_AFTER_MS = 60000; // while capped, try full rate again after this long
  private static readonly MAX_GAP_MS = 250; // a gap longer than this isn't a slow frame perhaps a hidden tab or stall
  private static readonly FPS_SMOOTHING = 0.05; // how fast the fps number shown in Settings follows the real value

  private startTime: number; // ms, time when game began, shifted forward by pauses
  private lastFrameTime: number; // ms
  private elapsedTime: number; // s, startTime → now
  private deltaTime: number; // s, this frame - last frame
  private accumulator: number; // s, the leftover time saved for the next frame
  private alphaValue: number; // 0..1, progress between two physics steps
  private fixedStepCount: number; // how many fixed physics steps fit right now
  private paused: boolean;
  private pauseStart: number; // ms, when pause began
  private frameCapMode: FrameCap;
  private capped: boolean;
  private lastRefreshTime: number; // ms, every rAF call, rendered or not
  private refreshMs: number; // ms, measured time between two screen refreshes
  private readonly refreshSamples: number[]; // frame gaps (ms) collected until the next refresh measure
  private judderFrameCount: number; // frames counted in this judder check
  private judderLateCount: number; // late frames in this judder check
  private judderCheckStart: number; // ms, when this judder check began
  private nextProbeTime: number; // ms, when to try full rate again
  private lastRenderTime: number; // ms, when the last frame was drawn (skipped refreshes don't count)
  private fpsValue: number; // the smoothed fps for Settings

  public constructor() {
    this.startTime = performance.now();
    this.lastFrameTime = this.startTime;
    this.elapsedTime = 0;
    this.deltaTime = 0;
    this.accumulator = 0;
    this.alphaValue = 0;
    this.fixedStepCount = 0;
    this.paused = false;
    this.pauseStart = 0;
    this.frameCapMode = 'auto';
    this.capped = false;
    this.lastRefreshTime = 0;
    this.refreshMs = 1000 / 60;
    this.refreshSamples = [];
    this.judderFrameCount = 0;
    this.judderLateCount = 0;
    this.judderCheckStart = 0;
    this.nextProbeTime = 0;
    this.lastRenderTime = 0;
    this.fpsValue = 60;
  }

  public get delta(): number {
    return this.deltaTime;
  }

  public get elapsed(): number {
    return this.elapsedTime;
  }

  public get alpha(): number {
    return this.alphaValue;
  }

  public get fixedDelta(): number {
    return Time.FIXED_DELTA;
  }

  public get fixedSteps(): number {
    return this.fixedStepCount;
  }

  public get isPaused(): boolean {
    return this.paused;
  }

  public get fps(): number {
    return this.fpsValue;
  }

  public get frameCap(): FrameCap {
    return this.frameCapMode;
  }

  public get isCapped(): boolean {
    return this.capped;
  }

  public setFrameCap(mode: FrameCap): void {
    this.frameCapMode = mode;
    this.capped = this.frameCapMode === 'half';
    this.judderFrameCount = this.judderLateCount = this.judderCheckStart = 0;
  }

  public pause(): void {
    if (this.paused) return;

    this.paused = true;
    this.pauseStart = performance.now();
  }

  public resume(): void {
    if (!this.paused) return;

    this.paused = false;
    const now = performance.now();
    const pauseDuration = now - this.pauseStart;
    this.startTime += pauseDuration;
    this.lastFrameTime = now;
    this.accumulator = 0;
  }

  public update(timestamp: number): boolean {
    if (this.shouldSkipRefresh(timestamp)) return false;

    if (this.paused) {
      this.deltaTime = 0;
      this.fixedStepCount = 0;
      return false;
    }

    const now = performance.now();
    this.deltaTime = Math.min(
      (now - this.lastFrameTime) / 1000,
      Time.MAX_DELTA,
    );
    this.lastFrameTime = now;
    this.elapsedTime = (this.lastFrameTime - this.startTime) / 1000;

    this.accumulator = Math.min(
      this.accumulator + this.deltaTime,
      Time.MAX_ACCUMULATOR,
    );

    this.fixedStepCount = 0;
    while (this.accumulator >= Time.FIXED_DELTA) {
      this.fixedStepCount++;
      this.accumulator -= Time.FIXED_DELTA;
    }

    this.alphaValue = this.accumulator / Time.FIXED_DELTA;
    return true;
  }

  private get lateThreshold(): number {
    return this.refreshMs * Time.LATE_GAP_MULTIPLIER;
  }

  private shouldSkipRefresh(timestamp: number): boolean {
    const gap = this.lastRefreshTime ? timestamp - this.lastRefreshTime : 0;
    this.lastRefreshTime = timestamp;

    if (gap <= 0 || gap > Time.MAX_GAP_MS) return false;

    this.measureRefresh(gap);

    if (this.frameCapMode === 'off' || this.paused) {
      this.recordRenderedFrame(timestamp);
      return false;
    }

    if (this.capped) return this.shouldSkipWhileCapped(timestamp);

    this.recordRenderedFrame(timestamp);
    if (this.frameCapMode === 'auto') this.checkForJudder(timestamp, gap);
    return false;
  }

  private measureRefresh(gap: number): void {
    this.refreshSamples.push(gap);
    if (this.refreshSamples.length < Time.REFRESH_SAMPLES) return;

    const sorted = [...this.refreshSamples].sort((a, b) => a - b);
    const index = Math.floor(sorted.length * Time.REFRESH_PERCENTILE);
    this.refreshMs = Math.max(
      Time.MIN_REFRESH_MS,
      sorted[index] ?? this.refreshMs,
    );
    this.refreshSamples.length = 0;
  }

  private shouldSkipWhileCapped(timestamp: number): boolean {
    if (timestamp - this.lastRenderTime < this.lateThreshold) return true;

    this.recordRenderedFrame(timestamp);
    if (this.frameCapMode === 'auto' && timestamp >= this.nextProbeTime) {
      this.capped = false;
      this.restartJudderCheck(timestamp);
    }
    return false;
  }

  private checkForJudder(timestamp: number, gap: number): void {
    if (!this.judderCheckStart) this.judderCheckStart = timestamp;
    this.judderFrameCount++;
    if (gap > this.lateThreshold) this.judderLateCount++;
    if (timestamp - this.judderCheckStart < Time.JUDDER_CHECK_MS) return;

    if (
      this.judderFrameCount >= Time.JUDDER_MIN_FRAMES &&
      this.judderLateCount / this.judderFrameCount >= Time.LATE_RATIO
    ) {
      this.capped = true;
      this.nextProbeTime = timestamp + Time.PROBE_AFTER_MS;
    }
    this.restartJudderCheck(timestamp);
  }

  private restartJudderCheck(timestamp: number): void {
    this.judderFrameCount = this.judderLateCount = 0;
    this.judderCheckStart = timestamp;
  }

  private recordRenderedFrame(timestamp: number): void {
    if (this.lastRenderTime) {
      const gap = timestamp - this.lastRenderTime;
      if (gap > 0 && gap < Time.MAX_GAP_MS) {
        this.fpsValue += (1000 / gap - this.fpsValue) * Time.FPS_SMOOTHING;
      }
    }
    this.lastRenderTime = timestamp;
  }
}
