/**
 * Frame timing: capped delta, elapsed time and fixed 60 Hz physics steps.
 * How it works: docs/HOW_IT_WORKS/02_TIME.md, /03_FIXED_STEP.md
 */
export default class Time {
  private static readonly MAX_DELTA = 0.05;
  private static readonly FIXED_DELTA = 1 / 60;
  private static readonly MAX_ACCUMULATOR = 0.2; // stops a stall queuing a burst of steps

  private start: number; // ms, time when game began, shifted forward by pauses
  private lastFrameTime: number; // ms
  private elapsedTime: number; // s, start → now
  private deltaTime: number; // s, this frame - last frame
  private accumulator: number; // s, the leftover time saved for the next frame
  private alphaValue: number; // 0..1, the value between two physics ticks
  private steps: number; // how many fixed physics jumps fit right now
  private paused: boolean;
  private pauseStart: number; // ms, when pause began

  public constructor() {
    this.start = performance.now();
    this.lastFrameTime = this.start;
    this.elapsedTime = 0;
    this.deltaTime = 0;
    this.accumulator = 0;
    this.alphaValue = 0;
    this.steps = 0;
    this.paused = false;
    this.pauseStart = 0;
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
    return this.steps;
  }

  public get isPaused(): boolean {
    return this.paused;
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
    this.start += pauseDuration;
    this.lastFrameTime = now;
    this.accumulator = 0;
  }

  public update(): boolean {
    if (this.paused) {
      this.deltaTime = 0;
      this.steps = 0;
      return false;
    }

    const now = performance.now();
    this.deltaTime = Math.min(
      (now - this.lastFrameTime) / 1000,
      Time.MAX_DELTA,
    );
    this.lastFrameTime = now;
    this.elapsedTime = (this.lastFrameTime - this.start) / 1000;

    this.accumulator = Math.min(
      this.accumulator + this.deltaTime,
      Time.MAX_ACCUMULATOR,
    );

    this.steps = 0;
    while (this.accumulator >= Time.FIXED_DELTA) {
      this.steps++;
      this.accumulator -= Time.FIXED_DELTA;
    }

    this.alphaValue = this.accumulator / Time.FIXED_DELTA;
    return true;
  }
}
