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

export function templatePart<Kind extends Element>(
  root: ParentNode,
  selector: string,
  kind: abstract new () => Kind,
  name: string,
): Kind {
  const found = root.querySelector(selector);
  if (!(found instanceof kind)) {
    throw new Error(`${name} template has no ${selector}`);
  }
  return found;
}
