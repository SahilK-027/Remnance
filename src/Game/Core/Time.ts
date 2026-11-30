export default class Time {
  private static readonly MAX_DELTA = 0.05; // s, game never advances more than this per frame
  private static readonly FIXED_DELTA = 1 / 60; // s, how far physics steps forward each time it runs
  private static readonly MAX_ACCUMULATOR = 0.2; // stops a stall queuing a burst of steps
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
  private lastRenderTime: number; // ms, timestamp of the last drawn frame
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
    this.recordFrame(timestamp);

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

  private recordFrame(timestamp: number): void {
    const gap = timestamp - this.lastRenderTime;
    if (this.lastRenderTime && gap > 0 && gap < Time.MAX_GAP_MS) {
      this.fpsValue += (1000 / gap - this.fpsValue) * Time.FPS_SMOOTHING;
    }
    this.lastRenderTime = timestamp;
  }
}
