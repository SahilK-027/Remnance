import { PERF_AUDIT } from '../../Config/perfAudit';
import type { DrawTriangles, PerfAuditResult } from '../../Types/perfAudit';

export default class PerfAuditReport {
  private static readonly LABEL_WIDTH = 17;
  private static readonly NUMBER_WIDTH = 7;

  private readonly summary: readonly string[];
  private readonly results: readonly PerfAuditResult[];
  private readonly triangles: ReadonlyMap<string, DrawTriangles>;

  public constructor(
    summary: readonly string[],
    results: readonly PerfAuditResult[],
    triangles: ReadonlyMap<string, DrawTriangles>,
  ) {
    this.summary = summary;
    this.results = results;
    this.triangles = triangles;
  }

  public get text(): string {
    const slowest = [...this.results].sort((a, b) => b.savedMs - a.savedMs);
    const heaviest = [...this.triangles]
      .map(([label, passes]) => ({
        label,
        passes,
        total: PerfAuditReport.total(passes),
      }))
      .filter(({ total }) => total >= PERF_AUDIT.minListed)
      .sort((a, b) => b.total - a.total);
    return [
      ...this.summary,
      '',
      'GPU MS SAVED WHEN OFF',
      ...slowest.map(({ label, savedMs }) =>
        PerfAuditReport.row(label, [PerfAuditReport.saving(savedMs)]),
      ),
      '',
      'THOUSAND TRIANGLES',
      PerfAuditReport.row('', ['screen', 'shadow', 'mirror']),
      ...heaviest.map(({ label, passes }) =>
        PerfAuditReport.row(
          label,
          [passes.screen, passes.shadow, passes.mirror].map((count) =>
            (count / 1000).toFixed(0),
          ),
        ),
      ),
    ].join('\n');
  }

  public static total(passes: DrawTriangles): number {
    return passes.screen + passes.shadow + passes.mirror;
  }

  private static saving(ms: number): string {
    const { noiseMs } = PERF_AUDIT;
    return ms < noiseMs ? `<${String(noiseMs)}` : ms.toFixed(1);
  }

  private static row(label: string, values: readonly string[]): string {
    const { LABEL_WIDTH, NUMBER_WIDTH } = PerfAuditReport;
    const numbers = values.map((value) => value.padStart(NUMBER_WIDTH));
    return label.slice(0, LABEL_WIDTH).padEnd(LABEL_WIDTH) + numbers.join('');
  }
}
