export type AnalyticsValue = string | number | boolean;

export type AnalyticsProps = Readonly<
  Record<string, AnalyticsValue | null | undefined>
>;

export interface AnalyticsConfig {
  readonly token: string; // Mixpanel project token, public by design
  readonly host: string; // Mixpanel API host
  readonly liveHosts: readonly string[]; // only these sites report, previews stay out
  readonly localBuild: string; // build stamp when Vercel gives no commit
  readonly queueLimit: number; // events held before the library arrives
  readonly textLength: number; // longest string value sent
  readonly errorLimit: number; // distinct errors reported per session
  readonly minSessionMs: number; // shorter visits send no session_end
}

export interface PerfSampleConfig {
  readonly windowMs: number; // play time each sample covers
  readonly minFrames: number; // a window with fewer frames is skipped
  readonly maxSamples: number; // per session
  readonly slowShare: number; // frame time quantile reported as the stutter fps
}
