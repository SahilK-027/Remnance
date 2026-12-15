import { PERF_SAMPLE } from '../../Config/analytics';
import type { AnalyticsProps } from '../../Types/analytics';
import type Analytics from './Analytics';

export default class PerfSampler {
  private readonly analytics: Analytics;
  private readonly frameTimes: number[]; // ms between drawn frames in this window
  private lastFrame: number; // ms, 0 after a break
  private windowStart: number; // ms
  private samples: number;

  public constructor(analytics: Analytics) {
    this.analytics = analytics;
    this.frameTimes = [];
    this.lastFrame = 0;
    this.windowStart = 0;
    this.samples = 0;
  }

  public update(
    timestamp: number,
    isLive: boolean,
    details: () => AnalyticsProps,
  ): void {
    if (!this.analytics.isLive || this.samples >= PERF_SAMPLE.maxSamples)
      return;
    if (!isLive) {
      this.lastFrame = 0;
      return;
    }
    if (this.lastFrame !== 0) this.frameTimes.push(timestamp - this.lastFrame);
    this.lastFrame = timestamp;
    if (this.windowStart === 0) this.windowStart = timestamp;
    if (
      timestamp - this.windowStart < PERF_SAMPLE.windowMs ||
      this.frameTimes.length < PERF_SAMPLE.minFrames
    )
      return;
    const sorted = [...this.frameTimes].sort((a, b) => a - b);
    const at = (share: number): number =>
      sorted[Math.min(sorted.length - 1, Math.floor(share * sorted.length))] ??
      0;
    this.samples++;
    this.analytics.track('perf_sample', {
      fps_p50: 1000 / at(0.5),
      fps_p5: 1000 / at(PERF_SAMPLE.slowShare),
      frames: sorted.length,
      minute: this.samples,
      ...details(),
    });
    this.frameTimes.length = 0;
    this.windowStart = 0;
  }
}
