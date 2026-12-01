export function elementFromTemplate(
  template: string,
  name: string,
): HTMLElement {
  const host = document.createElement('template');
  host.innerHTML = template.trim();
  const element = host.content.firstElementChild;
  if (!(element instanceof HTMLElement)) {
    throw new Error(`${name} template has no element`);
  }
  return element;
}
