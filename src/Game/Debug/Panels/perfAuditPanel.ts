import type { FolderApi } from 'tweakpane';
import type PerfAudit from '../PerfAudit';

export function addPerfAuditPanel(
  parent: FolderApi,
  perfAudit: PerfAudit,
): void {
  const folder = parent.addFolder({ title: 'Perf Audit', expanded: false });
  folder
    .addButton({ title: 'Run audit (press again to stop)' })
    .on('click', () => {
      if (perfAudit.isRunning) perfAudit.cancel();
      else perfAudit.start();
    });
  const report = folder.addBinding(perfAudit, 'report', {
    label: undefined,
    readonly: true,
    multiline: true,
    interval: 250,
  });
  const fitText = (): void => {
    const box = report.element.querySelector('textarea');
    if (!box) return;
    const lines = perfAudit.report.split('\n').length;
    box.style.height = `calc(var(--cnt-usz) * ${String(lines)})`;
  };
  report.on('change', fitText);
  fitText();
  folder.addButton({ title: 'Copy results' }).on('click', () => {
    navigator.clipboard.writeText(perfAudit.report).catch(console.error);
  });
}
