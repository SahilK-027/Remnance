const KEY = /\[([^\]]+)\]/;

export function keyCap(label: string): HTMLElement {
  const cap = document.createElement('span');
  cap.className = 'key-cap';
  cap.textContent = label;
  return cap;
}

export function keyText(text: string): (HTMLElement | string)[] {
  return text
    .split(KEY)
    .map((piece, index) => (index % 2 === 1 ? keyCap(piece) : piece));
}
