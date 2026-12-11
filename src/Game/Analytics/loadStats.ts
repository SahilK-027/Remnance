import type { AnalyticsProps } from '../../Types/analytics';

export function loadStats(): AnalyticsProps {
  const navigation = performance.getEntriesByType('navigation')[0] as
    | PerformanceNavigationTiming
    | undefined;
  const resources = performance.getEntriesByType(
    'resource',
  ) as PerformanceResourceTiming[];
  let bytes = navigation?.transferSize ?? 0;
  let cached = 0;
  for (const entry of resources) {
    bytes += entry.transferSize;
    if (entry.transferSize === 0 && entry.decodedBodySize > 0) cached++;
  }
  return {
    load_mb: bytes / 1048576,
    assets: resources.length,
    cached_share: resources.length > 0 ? cached / resources.length : 0,
    dom_ready_s: navigation
      ? navigation.domContentLoadedEventEnd / 1000
      : undefined,
  };
}
