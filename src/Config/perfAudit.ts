import type { PerfAuditConfig } from '../Types/perfAudit';

export const PERF_AUDIT = {
  settleMs: 400,
  settleFrames: 8, // above the 4 timer queries in flight, so no result comes from the step before
  measureMs: 700,
  measureFrames: 12,
  testedParts: 12, // heaviest parts by triangles, the rest are hidden together
  alwaysTested: ['Sky', 'Water', 'Weather', 'Snow'], // few triangles but many pixels
  noiseMs: 1.5, // frame times drift this much on their own, so smaller savings prove nothing
  minListed: 1000, // triangles
} as const satisfies PerfAuditConfig;
