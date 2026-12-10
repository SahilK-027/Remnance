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

function partTemplate(
  root: ParentNode,
  part: string,
  name: string,
): HTMLTemplateElement {
  const found = root.querySelector(`template[data-part="${part}"]`);
  if (!(found instanceof HTMLTemplateElement)) {
    throw new Error(`${name} template has no ${part} part`);
  }
  return found;
}

export function clonePart(
  root: ParentNode,
  part: string,
  name: string,
): HTMLElement {
  const element = partTemplate(
    root,
    part,
    name,
  ).content.firstElementChild?.cloneNode(true);
  if (!(element instanceof HTMLElement)) {
    throw new Error(`${name} ${part} part has no element`);
  }
  return element;
}

export function cloneSvgPart(
  root: ParentNode,
  part: string,
  name: string,
): SVGSVGElement {
  const element = partTemplate(
    root,
    part,
    name,
  ).content.firstElementChild?.cloneNode(true);
  if (!(element instanceof SVGSVGElement)) {
    throw new Error(`${name} ${part} part has no svg`);
  }
  return element;
}

export function cloneParts(
  root: ParentNode,
  part: string,
  name: string,
): DocumentFragment {
  const fragment = partTemplate(root, part, name).content.cloneNode(true);
  if (!(fragment instanceof DocumentFragment)) {
    throw new Error(`${name} ${part} part is empty`);
  }
  return fragment;
}

export function svgElement<Tag extends keyof SVGElementTagNameMap>(
  tag: Tag,
  attributes: Readonly<Record<string, string | number>>,
): SVGElementTagNameMap[Tag] {
  const element = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [name, value] of Object.entries(attributes)) {
    element.setAttribute(name, String(value));
  }
  return element;
}
