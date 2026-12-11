import type { AnalyticsConfig, PerfSampleConfig } from '../Types/analytics';

export const ANALYTICS: AnalyticsConfig = {
  token: '7f73a702c16c780f2590d0bbe851115e',
  host: 'https://api-js.mixpanel.com',
  liveHosts: ['remnance.vercel.app', 'remnance-beta-etfl.vercel.app'],
  localBuild: 'local',
  queueLimit: 50,
  textLength: 120,
  errorLimit: 5,
  minSessionMs: 1000,
};

export const PERF_SAMPLE: PerfSampleConfig = {
  windowMs: 60000,
  minFrames: 30,
  maxSamples: 30,
  slowShare: 0.95,
};
