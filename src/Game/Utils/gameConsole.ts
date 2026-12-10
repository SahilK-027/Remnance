import { CONSOLE } from '../../Config/console';
import type { ConsoleLevel, ConsoleSetup } from '../../Types/console';

let hasBanner = false; // a hot reload runs the entry again

export function consoleBanner(): void {
  if (hasBanner) return;
  hasBanner = true;
  const rows: string[] = [];
  for (let row = 0; row < CONSOLE.rowColors.length; row++) {
    rows.push(
      CONSOLE.titleLetters
        .map((letter) => CONSOLE.glyphs[letter][row])
        .join(''),
    );
  }
  console.log(
    `${rows.map((row) => `%c${row}`).join('\n')}\n%c${CONSOLE.subtitle}`,
    ...CONSOLE.rowColors.map((color) =>
      css({
        color,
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
  console.log(
    `%c${CONSOLE.note}`,
    css({
      'font-family': CONSOLE.sans,
      color: CONSOLE.cream,
      'font-size': '12.5px',
      'line-height': '1.65',
    }),
  );
  consoleLinks();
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
  const keyWidth = Math.max(...list.map(([key]) => key.length));
  const lines = [
    '',
    'YOUR SETUP',
    '',
    ...list.map(([key, value]) => `${key.padEnd(keyWidth)}   ${value}`),
    '',
  ];
  const width = Math.max(...lines.map((line) => line.length)) + 2;
  const base = {
    'font-family': CONSOLE.mono,
    'font-size': '11.5px',
    'line-height': '1.7',
    background: CONSOLE.card,
  };
  const edge = css({ ...base, color: CONSOLE.gold });
  const text = css({ ...base, color: CONSOLE.cream });
  const title = css({
    ...base,
    color: CONSOLE.gold,
    'font-weight': '800',
  });
  const styles: string[] = [];
  const format = lines
    .map((line) => {
      styles.push(edge, line === 'YOUR SETUP' ? title : text);
      return `%c▌%c  ${line.padEnd(width)}`;
    })
    .join('\n');
  console.log(format, ...styles);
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

function consoleLinks(): void {
  const keyWidth = Math.max(...CONSOLE.links.map(([key]) => key.length));
  const key = css({
    'font-family': CONSOLE.sans,
    color: CONSOLE.gold,
    'font-size': '11px',
    'font-weight': '800',
    'letter-spacing': '0.15em',
  });
  const value = css({
    'font-family': CONSOLE.sans,
    color: CONSOLE.cream,
    'font-size': '12px',
    'font-weight': '600',
  });
  const styles: string[] = [];
  const format = CONSOLE.links
    .map(([name, url]) => {
      styles.push(key, value);
      return `%c${name.toUpperCase().padEnd(keyWidth)}  %c${url}`;
    })
    .join('\n');
  console.log(format, ...styles);
}

function css(style: Readonly<Record<string, string>>): string {
  return Object.entries(style)
    .map(([name, value]) => `${name}:${value}`)
    .join(';');
}
