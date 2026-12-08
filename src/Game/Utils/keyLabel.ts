const NAMES: Readonly<Record<string, string>> = {
  Space: 'Space',
  Escape: 'Esc',
  ShiftLeft: 'Shift',
  ShiftRight: 'Shift',
  ArrowUp: '↑',
  ArrowDown: '↓',
  ArrowLeft: '←',
  ArrowRight: '→',
};

export function keyLabel(code: string): string {
  const named = NAMES[code];
  if (named) return named;
  if (code.startsWith('Key')) return code.slice('Key'.length);
  if (code.startsWith('Digit')) return code.slice('Digit'.length);
  return code;
}
