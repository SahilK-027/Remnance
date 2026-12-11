import { CONSOLE } from '../../Config/console';
import type {
  ConsoleLevel,
  ConsoleSection,
  ConsoleSetup,
} from '../../Types/console';

let hasBanner = false; // a hot reload runs the entry again

export function consoleBanner(): void {
  if (hasBanner) return;
  hasBanner = true;
  const rows = CONSOLE.logo;
  console.log(
    `${rows.map((row) => `%c${row}`).join('\n')}\n%c${CONSOLE.subtitle}`,
    ...CONSOLE.rowColors.map((color) =>
      css({
        color,
        'font-family': CONSOLE.mono,
        'font-weight': '700',
        'font-size': '10px',
        'line-height': '1.15',
      }),
    ),
    css({
      'font-family': CONSOLE.sans,
      'font-size': '10.5px',
      'font-weight': '600',
      'letter-spacing': '0.55em',
      color: CONSOLE.dim,
      padding: '0 0 4px 3px',
    }),
  );
  for (const section of CONSOLE.sections) consoleCard(section);
}

export function consoleSetup(setup: ConsoleSetup): void {
  const list: [string, string][] = [
    ['Quality', `${setup.quality}${setup.isAuto ? ' (picked for you)' : ''}`],
    ['Graphics', gpuLabel(setup.gpu)],
    ['Render scale', `${setup.pixelRatio.toFixed(2)}×`],
    [
      'Screen',
      `${String(innerWidth)} × ${String(innerHeight)} at ${String(devicePixelRatio)}x`,
    ],
  ];
  consoleCard({ title: 'Your setup', lines: list });
}

export function consoleNote(
  label: string,
  message: string,
  level: ConsoleLevel = 'info',
): void {
  console.log(
    `%c${label.toUpperCase()}%c ${message}`,
    css({
      background: CONSOLE.levels[level],
      color: CONSOLE.slate,
      padding: '2px 8px',
      'border-radius': '3px',
      'font-weight': '700',
      'font-size': '11px',
      'letter-spacing': '0.08em',
    }),
    css({ color: CONSOLE.cream, 'font-size': '12px' }),
  );
}

export function gpuLabel(raw: string): string {
  let name = raw.trim();
  if (!name) return 'Unknown';
  const angle = /^angle \(([^,]+),\s*(.+?)(?:,\s*[^,]*)?\)$/i.exec(name);
  if (angle?.[2]) name = angle[2];
  name = name
    .replace(/^angle metal renderer:\s*/i, '')
    .replace(/\s+(direct3d|vs_|ps_|opengl|vulkan).*$/i, '')
    .replace(/\/pcie.*$|\(tm\)|\(r\)/gi, '')
    .replace(/\s*\((?!.*\().*\)$/, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
  return name.replace(/[a-z0-9]+/gi, (word) => gpuWord(word));
}

function gpuWord(word: string): string {
  const known = CONSOLE.gpuWords[word.toLowerCase()];
  if (known) return known;
  if (/^m\d+$/i.test(word)) return word.toUpperCase();
  return word.charAt(0).toUpperCase() + word.slice(1);
}

function consoleCard(section: ConsoleSection): void {
  const labels = section.lines.filter((line) => typeof line !== 'string');
  const labelWidth = Math.max(0, ...labels.map(([label]) => label.length));
  const frame = css({ color: CONSOLE.brass, 'font-family': CONSOLE.mono });
  const title = css({
    color: CONSOLE.gold,
    'font-family': CONSOLE.mono,
    'font-weight': '800',
  });
  const text = css({ color: CONSOLE.cream, 'font-family': CONSOLE.mono });
  const label = css({ color: CONSOLE.dim, 'font-family': CONSOLE.mono });
  const rule = '─'.repeat(CONSOLE.ruleLength);
  const titleRule = '─'.repeat(
    Math.max(2, CONSOLE.ruleLength - section.title.length),
  );
  const styles = [frame, title, frame];
  const rows = [`%c┌─ %c${section.title} %c${titleRule}`];
  for (const line of section.lines) {
    if (typeof line === 'string') {
      rows.push(`%c│ %c${line}`);
      styles.push(frame, text);
    } else {
      rows.push(`%c│ %c${line[0].padEnd(labelWidth)}  ⇒  %c${line[1]}`);
      styles.push(frame, label, text);
    }
  }
  rows.push(`%c└${rule}────`);
  styles.push(frame);
  console.log(rows.join('\n'), ...styles);
}

function css(style: Readonly<Record<string, string>>): string {
  return Object.entries(style)
    .map(([name, value]) => `${name}:${value}`)
    .join(';');
}
