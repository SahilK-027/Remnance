export type AnalyticsValue = string | number | boolean;

export type AnalyticsProps = Readonly<
  Record<string, AnalyticsValue | null | undefined>
>;

export interface AnalyticsConfig {
  readonly token: string;
  readonly host: string;
  readonly liveHosts: readonly string[];
  readonly localBuild: string;
  readonly queueLimit: number;
  readonly textLength: number;
  readonly errorLimit: number;
  readonly minSessionMs: number;
}

export interface GoogleAnalyticsConfig {
  readonly measurementId: string;
  readonly scriptUrl: string;
  readonly renames: Readonly<Record<string, string>>;
}

export interface PerfSampleConfig {
  readonly windowMs: number;
  readonly minFrames: number;
  readonly maxSamples: number;
  readonly slowShare: number;
}
